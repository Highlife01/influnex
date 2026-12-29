import { getInfluNexAdminServices } from "@/lib/firebase/admin";
import { INFLUNEX_TENANT_ID } from "@/lib/firebase/isolation";
import {
  getMailboxConfig,
  isMailboxConfigured,
  MAIL_SYNC_COOLDOWN_MS,
  MAIL_SYNC_INTERVAL_MINUTES,
  MAIL_SYNC_INTERVAL_MS,
} from "./mailboxConfig";
import { fetchInboxSnapshotForSync } from "./imapClient";
import { DEFAULT_SIGNATURE_HTML } from "./mailTemplates";
import type {
  MailDraftRecord,
  MailFolderSummary,
  MailListItem,
  MailSettingsRecord,
  MailStatusPayload,
  MailSyncState,
} from "./mailboxTypes";

const SYNC_STATE_COL = "influnex_mailSyncState";
const CACHE_COL = "influnex_mailCache";
const DRAFTS_COL = "influnex_mailDrafts";
const SETTINGS_COL = "influnex_mailSettings";
const INFO_DOC_ID = "info";
const INBOX_CACHE_DOC_ID = "info_inbox";

export function defaultSyncState(): MailSyncState {
  const cfg = getMailboxConfig();
  return {
    accountEmail: cfg.user,
    imapHost: cfg.host,
    imapPort: cfg.port,
    smtpHost: cfg.smtpHost,
    smtpPort: cfg.smtpPort,
    configured: isMailboxConfigured(),
    lastSyncAt: null,
    nextSyncAt: null,
    syncIntervalMinutes: MAIL_SYNC_INTERVAL_MINUTES,
    lastSyncStatus: "NEVER",
    lastSyncError: null,
    lastSyncDurationMs: null,
    totalInbox: 0,
    unreadInbox: 0,
    unreadSpam: 0,
    lastSeenUid: 0,
    newMessagesInLastSync: 0,
  };
}

export async function getMailStatusFromCache(): Promise<MailStatusPayload> {
  const { firestore: db } = getInfluNexAdminServices();
  const [stateSnap, cacheSnap] = await Promise.all([
    db.collection(SYNC_STATE_COL).doc(INFO_DOC_ID).get(),
    db.collection(CACHE_COL).doc(INBOX_CACHE_DOC_ID).get(),
  ]);

  const base = defaultSyncState();
  const stateData = stateSnap.data() as Partial<MailSyncState> | undefined;
  const cacheData = cacheSnap.data() as
    | { items?: MailListItem[]; folders?: MailFolderSummary[] }
    | undefined;

  const state: MailSyncState = {
    ...base,
    ...(stateData
      ? {
          lastSyncAt: stateData.lastSyncAt ?? null,
          nextSyncAt: stateData.nextSyncAt ?? null,
          lastSyncStatus: stateData.lastSyncStatus ?? "NEVER",
          lastSyncError: stateData.lastSyncError ?? null,
          lastSyncDurationMs: stateData.lastSyncDurationMs ?? null,
          totalInbox: Number(stateData.totalInbox ?? 0),
          unreadInbox: Number(stateData.unreadInbox ?? 0),
          unreadSpam: Number(stateData.unreadSpam ?? 0),
          lastSeenUid: Number(stateData.lastSeenUid ?? 0),
          newMessagesInLastSync: Number(stateData.newMessagesInLastSync ?? 0),
        }
      : {}),
    accountEmail: base.accountEmail,
    imapHost: base.imapHost,
    imapPort: base.imapPort,
    smtpHost: base.smtpHost,
    smtpPort: base.smtpPort,
    configured: base.configured,
    syncIntervalMinutes: MAIL_SYNC_INTERVAL_MINUTES,
  };

  return {
    state,
    cachedMessages: Array.isArray(cacheData?.items) ? cacheData.items : [],
    folders: Array.isArray(cacheData?.folders) ? cacheData.folders : [],
  };
}

export async function runIncrementalInboxSync(options?: {
  force?: boolean;
}): Promise<{
  skipped: boolean;
  reason?: string;
  payload: MailStatusPayload;
}> {
  const current = await getMailStatusFromCache();
  if (!isMailboxConfigured()) {
    return { skipped: true, reason: "MAILBOX_NOT_CONFIGURED", payload: current };
  }

  const lastMs = current.state.lastSyncAt
    ? Date.parse(current.state.lastSyncAt)
    : 0;
  if (
    !options?.force &&
    Number.isFinite(lastMs) &&
    lastMs > 0 &&
    Date.now() - lastMs < MAIL_SYNC_COOLDOWN_MS
  ) {
    return { skipped: true, reason: "COOLDOWN_ACTIVE", payload: current };
  }

  const { firestore: db } = getInfluNexAdminServices();
  const startedAt = Date.now();

  try {
    const snapshot = await fetchInboxSnapshotForSync(40);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const nextIso = new Date(nowMs + MAIL_SYNC_INTERVAL_MS).toISOString();
    const prevLastUid = current.state.lastSeenUid;
    const newMessagesInLastSync =
      prevLastUid > 0
        ? snapshot.items.filter((item) => item.uid > prevLastUid).length
        : 0;

    const nextState: MailSyncState = {
      ...current.state,
      lastSyncAt: nowIso,
      nextSyncAt: nextIso,
      lastSyncStatus: "OK",
      lastSyncError: null,
      lastSyncDurationMs: nowMs - startedAt,
      totalInbox: snapshot.totalInbox,
      unreadInbox: snapshot.unreadInbox,
      unreadSpam: snapshot.unreadSpam,
      lastSeenUid: Math.max(prevLastUid, snapshot.lastSeenUid),
      newMessagesInLastSync,
    };

    const batch = db.batch();
    batch.set(db.collection(SYNC_STATE_COL).doc(INFO_DOC_ID), {
      tenantId: INFLUNEX_TENANT_ID,
      ...nextState,
      updatedAt: nowIso,
    });
    batch.set(db.collection(CACHE_COL).doc(INBOX_CACHE_DOC_ID), {
      tenantId: INFLUNEX_TENANT_ID,
      items: snapshot.items.map((item) => ({
        ...item,
        auth: item.auth ?? null,
      })),
      folders: snapshot.folders,
      updatedAt: nowIso,
    });
    await batch.commit();

    return {
      skipped: false,
      payload: {
        state: nextState,
        cachedMessages: snapshot.items,
        folders: snapshot.folders,
      },
    };
  } catch (error) {
    const nowIso = new Date().toISOString();
    const errMsg =
      error instanceof Error ? error.message.slice(0, 180) : "SYNC_FAILED";
    const errState: MailSyncState = {
      ...current.state,
      lastSyncStatus: "ERROR",
      lastSyncError: errMsg,
      lastSyncDurationMs: Date.now() - startedAt,
    };
    await db
      .collection(SYNC_STATE_COL)
      .doc(INFO_DOC_ID)
      .set(
        {
          tenantId: INFLUNEX_TENANT_ID,
          ...errState,
          updatedAt: nowIso,
        },
        { merge: true }
      )
      .catch(() => {});
    return {
      skipped: false,
      reason: errMsg,
      payload: {
        ...current,
        state: errState,
      },
    };
  }
}

export async function listMailDrafts(): Promise<MailDraftRecord[]> {
  const { firestore: db } = getInfluNexAdminServices();
  const snap = await db
    .collection(DRAFTS_COL)
    .where("tenantId", "==", INFLUNEX_TENANT_ID)
    .orderBy("updatedAt", "desc")
    .limit(50)
    .get()
    .catch(async () => {
      // Fallback if composite index isn't deployed yet
      return db
        .collection(DRAFTS_COL)
        .where("tenantId", "==", INFLUNEX_TENANT_ID)
        .limit(50)
        .get();
    });

  const drafts = snap.docs.map((d) => {
    const data = d.data() as Partial<MailDraftRecord>;
    return {
      id: d.id,
      to: String(data.to || ""),
      cc: String(data.cc || ""),
      bcc: String(data.bcc || ""),
      subject: String(data.subject || ""),
      htmlBody: String(data.htmlBody || ""),
      textBody: String(data.textBody || ""),
      ...(data.inReplyTo ? { inReplyTo: data.inReplyTo } : {}),
      ...(Array.isArray(data.references) ? { references: data.references } : {}),
      updatedAt: String(data.updatedAt || ""),
    };
  });
  drafts.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return drafts;
}

export async function upsertMailDraft(
  draft: Omit<MailDraftRecord, "updatedAt">
): Promise<MailDraftRecord> {
  const { firestore: db } = getInfluNexAdminServices();
  const nowIso = new Date().toISOString();
  const record: MailDraftRecord = {
    ...draft,
    updatedAt: nowIso,
  };
  await db.collection(DRAFTS_COL).doc(draft.id).set({
    tenantId: INFLUNEX_TENANT_ID,
    ...record,
  });
  return record;
}

export async function deleteMailDraft(id: string): Promise<void> {
  const { firestore: db } = getInfluNexAdminServices();
  await db.collection(DRAFTS_COL).doc(id).delete();
}

export async function getMailSettings(): Promise<MailSettingsRecord> {
  const { firestore: db } = getInfluNexAdminServices();
  const snap = await db.collection(SETTINGS_COL).doc(INFO_DOC_ID).get();
  const data = snap.data() as Partial<MailSettingsRecord> | undefined;
  return {
    signatureHtml:
      typeof data?.signatureHtml === "string"
        ? data.signatureHtml
        : DEFAULT_SIGNATURE_HTML,
    appendSignature:
      typeof data?.appendSignature === "boolean" ? data.appendSignature : true,
    customTemplates: Array.isArray(data?.customTemplates)
      ? data.customTemplates
      : [],
    updatedAt: String(data?.updatedAt || ""),
  };
}

export async function saveMailSettings(
  patch: Pick<
    MailSettingsRecord,
    "signatureHtml" | "appendSignature" | "customTemplates"
  >
): Promise<MailSettingsRecord> {
  const { firestore: db } = getInfluNexAdminServices();
  const nowIso = new Date().toISOString();
  const next: MailSettingsRecord = {
    ...patch,
    updatedAt: nowIso,
  };
  await db.collection(SETTINGS_COL).doc(INFO_DOC_ID).set({
    tenantId: INFLUNEX_TENANT_ID,
    ...next,
  });
  return next;
}
