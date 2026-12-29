import { ImapFlow, type FetchMessageObject, type ListResponse } from "imapflow";
import { simpleParser } from "mailparser";
import {
  getMailboxConfig,
  resolvePublicMailHost,
} from "./mailboxConfig";
import type {
  MailAttachmentMeta,
  MailFolderRole,
  MailFolderSummary,
  MailFullMessage,
  MailListItem,
  MailMessageAction,
} from "./mailboxTypes";
import {
  hasRemoteImagesInHtml,
  htmlToPlainPreview,
  parseAuthResultsHeader,
  sanitizeMailHtml,
  textToMailHtml,
} from "./sanitizeMail";

const SILENT_LOGGER = {
  debug() {},
  info() {},
  warn() {},
  error() {},
};

async function withImapClient<T>(
  fn: (client: ImapFlow) => Promise<T>
): Promise<T> {
  const cfg = getMailboxConfig();
  if (!cfg.pass) {
    throw new Error("MAILBOX_PASSWORD_MISSING");
  }
  const address = await resolvePublicMailHost(cfg.host);
  const client = new ImapFlow({
    host: address,
    port: cfg.port,
    secure: cfg.secure,
    auth: { user: cfg.user, pass: cfg.pass },
    logger: SILENT_LOGGER,
    disableAutoIdle: true,
    tls: { rejectUnauthorized: true, servername: cfg.host },
    clientInfo: { name: "InfluNex Mail", version: "1.0.0" },
    greetingTimeout: 12_000,
    socketTimeout: 20_000,
  });
  client.on("error", () => {});

  try {
    await client.connect();
    return await fn(client);
  } finally {
    try {
      await client.logout();
    } catch {
      try {
        client.close();
      } catch {
        // ignore close errors
      }
    }
  }
}

function classifyFolderRole(box: ListResponse): MailFolderRole {
  const use = (box.specialUse || "").toLowerCase();
  const name = `${box.path} ${box.name}`.toLowerCase();
  if (use === "\\inbox" || box.path.toUpperCase() === "INBOX") return "inbox";
  if (use === "\\sent" || /\b(sent|gönderil|gonderil)\b/.test(name)) return "sent";
  if (use === "\\drafts" || /\b(draft|taslak)\b/.test(name)) return "drafts";
  if (use === "\\junk" || /\b(spam|junk|önemsiz|onemsiz)\b/.test(name)) return "spam";
  if (use === "\\trash" || /\b(trash|bin|deleted|çöp|cop|silin)\b/.test(name)) return "trash";
  if (use === "\\archive" || /\b(archive|arşiv|arsiv)\b/.test(name)) return "archive";
  return "custom";
}

function localizedFolderName(role: MailFolderRole, rawName: string): string {
  switch (role) {
    case "inbox":
      return "Gelen Kutusu";
    case "sent":
      return "Gönderilenler";
    case "drafts":
      return "Taslaklar";
    case "archive":
      return "Arşiv";
    case "spam":
      return "Spam";
    case "trash":
      return "Çöp Kutusu";
    default:
      return rawName;
  }
}

function sortOrderForRole(role: MailFolderRole): number {
  const map: Record<MailFolderRole, number> = {
    inbox: 0,
    sent: 1,
    drafts: 2,
    archive: 3,
    spam: 4,
    trash: 5,
    custom: 6,
  };
  return map[role];
}

async function resolveFolderPath(
  client: ImapFlow,
  target: string,
  createIfMissing = false
): Promise<string | null> {
  const clean = target.trim();
  const list = await client.list();

  const exact = list.find((b) => b.path === clean);
  if (exact) return exact.path;

  const roleLower = clean.toLowerCase();
  if (
    roleLower === "inbox" ||
    roleLower === "sent" ||
    roleLower === "drafts" ||
    roleLower === "archive" ||
    roleLower === "spam" ||
    roleLower === "trash"
  ) {
    const match = list.find((b) => classifyFolderRole(b) === roleLower);
    if (match) return match.path;
    if (roleLower === "inbox") return "INBOX";

    if (createIfMissing) {
      const preferredName: Record<string, string> = {
        sent: "Sent",
        drafts: "Drafts",
        archive: "Archive",
        spam: "Spam",
        trash: "Trash",
      };
      const newPath = preferredName[roleLower] || clean;
      try {
        await client.mailboxCreate(newPath);
        return newPath;
      } catch {
        return null;
      }
    }
    return null;
  }

  return null;
}

function extractFirstAddr(
  list?: Array<{ name?: string; address?: string }>
): { name: string; email: string } {
  const first = list?.[0];
  return {
    name: (first?.name || "").trim(),
    email: (first?.address || "").trim(),
  };
}

function joinAddrs(list?: Array<{ name?: string; address?: string }>): string {
  return (list || [])
    .map((item) => {
      const addr = (item.address || "").trim();
      const name = (item.name || "").trim();
      if (!addr) return "";
      return name ? `${name} <${addr}>` : addr;
    })
    .filter(Boolean)
    .join(", ");
}

function bodyStructureHasAttachment(node: unknown): boolean {
  if (!node || typeof node !== "object") return false;
  const n = node as {
    disposition?: string;
    dispositionParameters?: { filename?: string; name?: string };
    parameters?: { filename?: string; name?: string };
    childNodes?: unknown[];
  };
  if (String(n.disposition || "").toLowerCase() === "attachment") return true;
  if (n.dispositionParameters?.filename || n.dispositionParameters?.name) return true;
  if (n.parameters?.filename || n.parameters?.name) return true;
  if (Array.isArray(n.childNodes)) {
    return n.childNodes.some(bodyStructureHasAttachment);
  }
  return false;
}

function mapSummary(msg: FetchMessageObject, folder: string): MailListItem {
  const from = extractFirstAddr(msg.envelope?.from);
  const to = joinAddrs(msg.envelope?.to);
  const rawDate = msg.envelope?.date ?? msg.internalDate;
  const isoDate =
    rawDate instanceof Date && Number.isFinite(rawDate.getTime())
      ? rawDate.toISOString()
      : new Date().toISOString();
  const flags = msg.flags ?? new Set<string>();
  const authHeaderRaw = msg.headers
    ? Buffer.isBuffer(msg.headers)
      ? msg.headers.toString("utf8")
      : String(msg.headers)
    : "";

  return {
    uid: msg.uid,
    folder,
    messageId: (msg.envelope?.messageId || "").trim(),
    subject: (msg.envelope?.subject || "(Konusuz)").trim() || "(Konusuz)",
    fromName: from.name || from.email || "Bilinmeyen Gönderen",
    fromEmail: from.email,
    to,
    date: isoDate,
    seen: flags.has("\\Seen"),
    flagged: flags.has("\\Flagged"),
    hasAttachments: bodyStructureHasAttachment(msg.bodyStructure),
    preview: "",
    auth: parseAuthResultsHeader(authHeaderRaw),
  };
}

export async function listMailFolders(): Promise<MailFolderSummary[]> {
  return withImapClient(async (client) => {
    const boxes = await client.list();
    const summaries: MailFolderSummary[] = [];

    for (const box of boxes) {
      const role = classifyFolderRole(box);
      let total = 0;
      let unseen = 0;
      try {
        const status = await client.status(box.path, {
          messages: true,
          unseen: true,
        });
        if (status) {
          total = status.messages ?? 0;
          unseen = status.unseen ?? 0;
        }
      } catch {
        // non-selectable container folder
      }
      summaries.push({
        id: role === "custom" ? `custom:${box.path}` : role,
        path: box.path,
        name: localizedFolderName(role, box.name),
        role,
        total,
        unseen,
      });
    }

    summaries.sort(
      (a, b) =>
        sortOrderForRole(a.role) - sortOrderForRole(b.role) ||
        a.name.localeCompare(b.name, "tr")
    );
    return summaries;
  });
}

export async function listFolderMessages(params: {
  folder: string;
  query?: string;
  unseenOnly?: boolean;
  flaggedOnly?: boolean;
  limit?: number;
  cursorUid?: number | null;
}): Promise<{
  folderPath: string;
  items: MailListItem[];
  nextCursorUid: number | null;
  totalMatching: number;
  unseenInFolder: number;
}> {
  const limit = Math.min(Math.max(params.limit ?? 30, 1), 60);
  return withImapClient(async (client) => {
    const folderPath = await resolveFolderPath(client, params.folder, false);
    if (!folderPath) {
      return {
        folderPath: params.folder,
        items: [],
        nextCursorUid: null,
        totalMatching: 0,
        unseenInFolder: 0,
      };
    }

    const lock = await client.getMailboxLock(folderPath);
    try {
      const unseenSearch = await client.search({ seen: false }, { uid: true });
      const unseenInFolder = Array.isArray(unseenSearch) ? unseenSearch.length : 0;

      const criteria: Record<string, unknown> = {};
      if (params.unseenOnly) criteria.seen = false;
      if (params.flaggedOnly) criteria.flagged = true;
      const q = (params.query || "").trim();
      if (q) {
        criteria.or = [{ subject: q }, { from: q }, { to: q }, { body: q }];
      }
      const searchTarget = Object.keys(criteria).length > 0 ? criteria : { all: true };
      const rawUids = await client.search(searchTarget, { uid: true });
      const allUids = (Array.isArray(rawUids) ? rawUids : []).sort((a, b) => b - a);
      const totalMatching = allUids.length;

      const filteredUids =
        params.cursorUid && params.cursorUid > 0
          ? allUids.filter((uid) => uid < params.cursorUid!)
          : allUids;

      const pageUids = filteredUids.slice(0, limit);
      const nextCursorUid =
        filteredUids.length > limit ? (pageUids[pageUids.length - 1] ?? null) : null;

      if (pageUids.length === 0) {
        return {
          folderPath,
          items: [],
          nextCursorUid: null,
          totalMatching,
          unseenInFolder,
        };
      }

      const fetched: MailListItem[] = [];
      for await (const msg of client.fetch(
        pageUids,
        {
          uid: true,
          flags: true,
          envelope: true,
          internalDate: true,
          bodyStructure: true,
          headers: ["authentication-results", "received-spf", "dkim-signature"],
        },
        { uid: true }
      )) {
        fetched.push(mapSummary(msg, folderPath));
      }

      fetched.sort((a, b) => b.uid - a.uid);
      return {
        folderPath,
        items: fetched,
        nextCursorUid,
        totalMatching,
        unseenInFolder,
      };
    } finally {
      lock.release();
    }
  });
}

export async function fetchInboxSnapshotForSync(limit = 40): Promise<{
  items: MailListItem[];
  folders: MailFolderSummary[];
  totalInbox: number;
  unreadInbox: number;
  unreadSpam: number;
  lastSeenUid: number;
}> {
  return withImapClient(async (client) => {
    const boxes = await client.list();
    const folders: MailFolderSummary[] = [];
    let totalInbox = 0;
    let unreadInbox = 0;
    let unreadSpam = 0;

    for (const box of boxes) {
      const role = classifyFolderRole(box);
      let total = 0;
      let unseen = 0;
      try {
        const status = await client.status(box.path, {
          messages: true,
          unseen: true,
        });
        if (status) {
          total = status.messages ?? 0;
          unseen = status.unseen ?? 0;
        }
      } catch {
        // ignore unselectable
      }
      if (role === "inbox") {
        totalInbox = total;
        unreadInbox = unseen;
      }
      if (role === "spam") {
        unreadSpam = unseen;
      }
      folders.push({
        id: role === "custom" ? `custom:${box.path}` : role,
        path: box.path,
        name: localizedFolderName(role, box.name),
        role,
        total,
        unseen,
      });
    }

    folders.sort(
      (a, b) =>
        sortOrderForRole(a.role) - sortOrderForRole(b.role) ||
        a.name.localeCompare(b.name, "tr")
    );

    const lock = await client.getMailboxLock("INBOX");
    let items: MailListItem[] = [];
    let lastSeenUid = 0;
    try {
      const rawUids = await client.search({ all: true }, { uid: true });
      const sorted = (Array.isArray(rawUids) ? rawUids : []).sort((a, b) => b - a);
      lastSeenUid = sorted[0] ?? 0;
      const pageUids = sorted.slice(0, Math.min(limit, 50));

      if (pageUids.length > 0) {
        const list: MailListItem[] = [];
        for await (const msg of client.fetch(
          pageUids,
          {
            uid: true,
            flags: true,
            envelope: true,
            internalDate: true,
            bodyStructure: true,
            headers: ["authentication-results", "received-spf", "dkim-signature"],
          },
          { uid: true }
        )) {
          list.push(mapSummary(msg, "INBOX"));
        }
        list.sort((a, b) => b.uid - a.uid);
        items = list;
      }
    } finally {
      lock.release();
    }

    return {
      items,
      folders,
      totalInbox,
      unreadInbox,
      unreadSpam,
      lastSeenUid,
    };
  });
}

export async function readFullMessage(params: {
  folder: string;
  uid: number;
  markSeen?: boolean;
}): Promise<MailFullMessage | null> {
  return withImapClient(async (client) => {
    const folderPath = await resolveFolderPath(client, params.folder, false);
    if (!folderPath) return null;

    const lock = await client.getMailboxLock(folderPath);
    try {
      const msg = await client.fetchOne(
        String(params.uid),
        {
          uid: true,
          flags: true,
          envelope: true,
          internalDate: true,
          bodyStructure: true,
          headers: ["authentication-results", "received-spf", "dkim-signature"],
          source: { maxLength: 12 * 1024 * 1024 },
        },
        { uid: true }
      );
      if (!msg || !msg.source) return null;

      const parsed = await simpleParser(msg.source);
      const summary = mapSummary(msg, folderPath);
      const rawHtml =
        typeof parsed.html === "string" && parsed.html.trim()
          ? parsed.html
          : textToMailHtml(parsed.text || "");
      const sanitizedHtml = sanitizeMailHtml(rawHtml);
      const plainText = (parsed.text || htmlToPlainPreview(rawHtml, 20_000)).trim();

      const attachments: MailAttachmentMeta[] = (parsed.attachments || []).map(
        (att, index) => ({
          index,
          filename: att.filename || `ek-${index + 1}`,
          contentType: att.contentType || "application/octet-stream",
          size: att.size || att.content?.length || 0,
          cid: att.contentId,
          inline: att.contentDisposition === "inline",
        })
      );

      if (params.markSeen && !summary.seen) {
        try {
          await client.messageFlagsAdd(String(params.uid), ["\\Seen"], {
            uid: true,
          });
          summary.seen = true;
        } catch {
          // non-fatal
        }
      }

      const ccAddr = parsed.cc;
      const cc = Array.isArray(ccAddr)
        ? ccAddr.map((c) => c.text).filter(Boolean).join(", ")
        : ccAddr?.text || "";
      const replyToAddr = parsed.replyTo;
      const replyTo = Array.isArray(replyToAddr)
        ? replyToAddr.map((c) => c.text).filter(Boolean).join(", ")
        : replyToAddr?.text || summary.fromEmail;
      const refs = Array.isArray(parsed.references)
        ? parsed.references
        : parsed.references
          ? [parsed.references]
          : [];

      return {
        ...summary,
        preview: htmlToPlainPreview(sanitizedHtml || plainText, 160),
        hasAttachments: attachments.length > 0,
        cc,
        replyTo,
        references: refs.slice(-10),
        html: sanitizedHtml,
        text: plainText,
        hasRemoteImages: hasRemoteImagesInHtml(sanitizedHtml),
        attachments,
      };
    } finally {
      lock.release();
    }
  });
}

export async function readMessageAttachment(params: {
  folder: string;
  uid: number;
  index: number;
}): Promise<{
  filename: string;
  contentType: string;
  content: Buffer;
} | null> {
  return withImapClient(async (client) => {
    const folderPath = await resolveFolderPath(client, params.folder, false);
    if (!folderPath) return null;

    const lock = await client.getMailboxLock(folderPath);
    try {
      const msg = await client.fetchOne(
        String(params.uid),
        { source: { maxLength: 16 * 1024 * 1024 } },
        { uid: true }
      );
      if (!msg || !msg.source) return null;
      const parsed = await simpleParser(msg.source);
      const att = parsed.attachments?.[params.index];
      if (!att) return null;
      const safeFilename = (att.filename || `ek-${params.index + 1}`)
        .replace(/[\r\n"\\/]/g, "_")
        .slice(0, 140);
      return {
        filename: safeFilename,
        contentType: att.contentType || "application/octet-stream",
        content: att.content,
      };
    } finally {
      lock.release();
    }
  });
}

export async function applyMessageAction(params: {
  folder: string;
  uids: number[];
  action: MailMessageAction;
  destination?: string;
}): Promise<{ ok: boolean; processed: number }> {
  const cleanUids = [...new Set(params.uids.filter((u) => Number.isInteger(u) && u > 0))];
  if (cleanUids.length === 0) return { ok: true, processed: 0 };

  return withImapClient(async (client) => {
    const folderPath = await resolveFolderPath(client, params.folder, false);
    if (!folderPath) return { ok: false, processed: 0 };

    const lock = await client.getMailboxLock(folderPath);
    try {
      const target = cleanUids.join(",");
      switch (params.action) {
        case "seen":
          await client.messageFlagsAdd(target, ["\\Seen"], { uid: true });
          break;
        case "unseen":
          await client.messageFlagsRemove(target, ["\\Seen"], { uid: true });
          break;
        case "flag":
          await client.messageFlagsAdd(target, ["\\Flagged"], { uid: true });
          break;
        case "unflag":
          await client.messageFlagsRemove(target, ["\\Flagged"], { uid: true });
          break;
        case "move": {
          const destPath = await resolveFolderPath(
            client,
            params.destination || "archive",
            true
          );
          if (!destPath) return { ok: false, processed: 0 };
          await client.messageMove(target, destPath, { uid: true });
          break;
        }
        case "delete": {
          const lower = folderPath.toLowerCase();
          const alreadyTrash = /\b(trash|bin|deleted|çöp|cop|silin)\b/.test(lower);
          if (alreadyTrash) {
            await client.messageDelete(target, { uid: true });
          } else {
            const trashPath = await resolveFolderPath(client, "trash", true);
            if (trashPath && trashPath !== folderPath) {
              await client.messageMove(target, trashPath, { uid: true });
            } else {
              await client.messageDelete(target, { uid: true });
            }
          }
          break;
        }
      }
      return { ok: true, processed: cleanUids.length };
    } finally {
      lock.release();
    }
  });
}

export async function appendSentMessage(rawMime: Buffer): Promise<boolean> {
  try {
    return await withImapClient(async (client) => {
      const sentFolder = await resolveFolderPath(client, "sent", true);
      if (!sentFolder) return false;
      await client.append(sentFolder, rawMime, ["\\Seen"]);
      return true;
    });
  } catch {
    return false;
  }
}
