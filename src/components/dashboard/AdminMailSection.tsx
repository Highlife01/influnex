"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import type { User } from "firebase/auth";
import {
  Archive,
  AlertOctagon,
  Bold,
  Check,
  CheckCheck,
  Clock,
  Eye,
  FileText,
  Forward,
  Inbox,
  Italic,
  Link2,
  List,
  Loader2,
  Mail,
  MailOpen,
  Paperclip,
  PenSquare,
  RefreshCw,
  Reply,
  ReplyAll,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  Underline,
  Undo2,
  X,
} from "lucide-react";
import type {
  MailComposeAttachmentInput,
  MailDraftRecord,
  MailFolderSummary,
  MailFullMessage,
  MailListItem,
  MailMessageAction,
  MailSettingsRecord,
  MailSyncState,
  MailTemplateRecord,
} from "@/lib/email/mailboxTypes";
import { extractInitials } from "@/lib/avatar";

export interface MailContactSuggestion {
  email: string;
  name: string;
}

interface AdminMailSectionProps {
  user: User | null;
  contacts: MailContactSuggestion[];
  onUnreadCountChange?: (count: number) => void;
  pushLog?: (msg: string) => void;
}

interface ComposeState {
  draftId?: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  htmlBody: string;
  inReplyTo?: string;
  references?: string[];
  showCcBcc: boolean;
  attachments: Array<MailComposeAttachmentInput & { size: number }>;
}

interface PendingSendState {
  payload: ComposeState;
  secondsLeft: number;
}

const DEFAULT_FOLDERS: MailFolderSummary[] = [
  { id: "inbox", path: "INBOX", name: "Gelen Kutusu", role: "inbox", total: 0, unseen: 0 },
  { id: "sent", path: "Sent", name: "Gönderilenler", role: "sent", total: 0, unseen: 0 },
  { id: "drafts", path: "Drafts", name: "Taslaklar", role: "drafts", total: 0, unseen: 0 },
  { id: "archive", path: "Archive", name: "Arşiv", role: "archive", total: 0, unseen: 0 },
  { id: "spam", path: "Spam", name: "Spam", role: "spam", total: 0, unseen: 0 },
  { id: "trash", path: "Trash", name: "Çöp Kutusu", role: "trash", total: 0, unseen: 0 },
];

function formatRelativeDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const date = new Date(ms);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return date.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "short",
  });
}

function formatFullDateTime(iso: string | null): string {
  if (!iso) return "Henüz yapılmadı";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "—";
  return new Date(ms).toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildSandboxedEmailDoc(html: string, allowRemoteImages: boolean): string {
  const csp = allowRemoteImages
    ? "default-src 'none'; style-src 'unsafe-inline'; img-src https: http: data:; font-src data:;"
    : "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:;";
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta http-equiv="Content-Security-Policy" content="${csp}" />
<style>
  body { margin: 0; padding: 16px; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 14px; line-height: 1.65; color: #090d16; background: #ffffff; word-break: break-word; }
  img { max-width: 100%; height: auto; }
  table { max-width: 100%; }
  a { color: #1e3a8a; font-weight: 600; }
  blockquote { margin: 12px 0; padding-left: 12px; border-left: 3px solid #475569; color: #1e293b; }
</style>
</head>
<body>${html || "<p style='color:#334155'>(Boş ileti)</p>"}</body>
</html>`;
}

function renderFolderIcon(role: MailFolderSummary["role"]) {
  switch (role) {
    case "inbox":
      return <Inbox size={15} />;
    case "sent":
      return <Send size={15} />;
    case "drafts":
      return <FileText size={15} />;
    case "archive":
      return <Archive size={15} />;
    case "spam":
      return <AlertOctagon size={15} />;
    case "trash":
      return <Trash2 size={15} />;
    default:
      return <Mail size={15} />;
  }
}

export function AdminMailSection({
  user,
  contacts,
  onUnreadCountChange,
  pushLog,
}: AdminMailSectionProps) {
  const [syncState, setSyncState] = useState<MailSyncState | null>(null);
  const [folders, setFolders] = useState<MailFolderSummary[]>(DEFAULT_FOLDERS);
  const [activeFolder, setActiveFolder] = useState<string>("inbox");
  const [messages, setMessages] = useState<MailListItem[]>([]);
  const [drafts, setDrafts] = useState<MailDraftRecord[]>([]);
  const [nextCursorUid, setNextCursorUid] = useState<number | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "unseen" | "flagged">("all");
  const [selectedUids, setSelectedUids] = useState<number[]>([]);

  const [selectedMessage, setSelectedMessage] = useState<MailFullMessage | null>(null);
  const [loadingMessage, setLoadingMessage] = useState(false);
  const [allowRemoteImages, setAllowRemoteImages] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  const [settings, setSettings] = useState<MailSettingsRecord | null>(null);
  const [builtInTemplates, setBuiltInTemplates] = useState<MailTemplateRecord[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsDraftSig, setSettingsDraftSig] = useState("");
  const [settingsAppendSig, setSettingsAppendSig] = useState(true);
  const [settingsCustomTpls, setSettingsCustomTpls] = useState<MailTemplateRecord[]>([]);
  const [newTplName, setNewTplName] = useState("");
  const [newTplSubject, setNewTplSubject] = useState("");
  const [newTplBody, setNewTplBody] = useState("");

  const [compose, setCompose] = useState<ComposeState | null>(null);
  const [showTemplatesMenu, setShowTemplatesMenu] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [sendingNow, setSendingNow] = useState(false);
  const [pendingSend, setPendingSend] = useState<PendingSendState | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pendingSendTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const authHeaders = useCallback(async (): Promise<Record<string, string>> => {
    if (!user) throw new Error("Giriş gerekli.");
    const token = await user.getIdToken();
    return {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
  }, [user]);

  const showToast = useCallback(
    (msg: string) => {
      setStatusNotice(msg);
      pushLog?.(msg);
      setTimeout(() => {
        setStatusNotice((prev) => (prev === msg ? null : prev));
      }, 4000);
    },
    [pushLog]
  );

  const loadCachedStatus = useCallback(async () => {
    if (!user) return;
    setLoadingList(true);
    setErrorMsg(null);
    try {
      const headers = await authHeaders();
      const res = await fetch("/api/v1/admin/mail/status", { headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "E-posta durumu alınamadı.");
      setSyncState(data.state);
      if (Array.isArray(data.folders) && data.folders.length > 0) {
        const merged = [...DEFAULT_FOLDERS];
        for (const f of data.folders as MailFolderSummary[]) {
          const idx = merged.findIndex((m) => m.role === f.role && f.role !== "custom");
          if (idx >= 0) merged[idx] = f;
          else if (f.role === "custom") merged.push(f);
        }
        setFolders(merged);
      }
      setMessages(Array.isArray(data.cachedMessages) ? data.cachedMessages : []);
      onUnreadCountChange?.(Number(data.state?.unreadInbox ?? 0));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Bağlantı hatası.");
    } finally {
      setLoadingList(false);
    }
  }, [authHeaders, onUnreadCountChange, user]);

  const loadDrafts = useCallback(async () => {
    if (!user) return;
    try {
      const headers = await authHeaders();
      const res = await fetch("/api/v1/admin/mail/drafts", { headers });
      if (!res.ok) return;
      const data = await res.json();
      setDrafts(Array.isArray(data.drafts) ? data.drafts : []);
    } catch {
      // ignore non-fatal
    }
  }, [authHeaders, user]);

  const loadSettings = useCallback(async () => {
    if (!user) return;
    try {
      const headers = await authHeaders();
      const res = await fetch("/api/v1/admin/mail/settings", { headers });
      if (!res.ok) return;
      const data = await res.json();
      if (data.settings) {
        setSettings(data.settings);
        setSettingsDraftSig(data.settings.signatureHtml || "");
        setSettingsAppendSig(Boolean(data.settings.appendSignature));
        setSettingsCustomTpls(
          Array.isArray(data.settings.customTemplates)
            ? data.settings.customTemplates
            : []
        );
      }
      if (Array.isArray(data.builtInTemplates)) {
        setBuiltInTemplates(data.builtInTemplates);
      }
    } catch {
      // ignore
    }
  }, [authHeaders, user]);

  const loadFolderLive = useCallback(
    async (
      folder: string,
      opts?: { query?: string; mode?: "all" | "unseen" | "flagged"; cursor?: number | null }
    ) => {
      if (!user) return;
      if (folder === "drafts") {
        await loadDrafts();
        return;
      }
      setLoadingList(true);
      setErrorMsg(null);
      try {
        const headers = await authHeaders();
        const params = new URLSearchParams({ folder, limit: "30" });
        const q = (opts?.query ?? appliedQuery).trim();
        const mode = opts?.mode ?? filterMode;
        if (q) params.set("q", q);
        if (mode === "unseen") params.set("unseen", "1");
        if (mode === "flagged") params.set("flagged", "1");
        if (opts?.cursor) params.set("cursor", String(opts.cursor));

        const res = await fetch(`/api/v1/admin/mail/messages?${params.toString()}`, {
          headers,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Klasör okunamadı.");

        const incoming = Array.isArray(data.items) ? (data.items as MailListItem[]) : [];
        if (opts?.cursor) {
          setMessages((prev) => [...prev, ...incoming]);
        } else {
          setMessages(incoming);
        }
        setNextCursorUid(data.nextCursorUid ?? null);
        if (folder === "inbox" && typeof data.unseenInFolder === "number") {
          onUnreadCountChange?.(data.unseenInFolder);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "IMAP bağlantı hatası.");
      } finally {
        setLoadingList(false);
      }
    },
    [appliedQuery, authHeaders, filterMode, loadDrafts, onUnreadCountChange, user]
  );

  const runSyncNow = useCallback(
    async (force = true) => {
      if (!user || syncing) return;
      setSyncing(true);
      setErrorMsg(null);
      try {
        const headers = await authHeaders();
        const res = await fetch(
          `/api/v1/admin/mail/sync${force ? "?force=1" : ""}`,
          { method: "POST", headers }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.reason || data.error || "Tarama başarısız.");
        if (data.payload?.state) {
          setSyncState(data.payload.state);
          onUnreadCountChange?.(Number(data.payload.state.unreadInbox ?? 0));
        }
        if (Array.isArray(data.payload?.folders) && data.payload.folders.length > 0) {
          const merged = [...DEFAULT_FOLDERS];
          for (const f of data.payload.folders as MailFolderSummary[]) {
            const idx = merged.findIndex((m) => m.role === f.role && f.role !== "custom");
            if (idx >= 0) merged[idx] = f;
            else if (f.role === "custom") merged.push(f);
          }
          setFolders(merged);
        }
        if (activeFolder === "inbox" && Array.isArray(data.payload?.cachedMessages)) {
          setMessages(data.payload.cachedMessages);
        }
        if (data.skipped) {
          showToast(
            data.reason === "COOLDOWN_ACTIVE"
              ? "Az önce tarandı; 1 dk sonra tekrar deneyebilirsiniz."
              : "Posta kutusu senkronize."
          );
        } else {
          showToast(
            `Posta kutusu tarandı (${data.payload?.state?.newMessagesInLastSync ?? 0} yeni ileti).`
          );
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Tarama hatası.");
      } finally {
        setSyncing(false);
      }
    },
    [activeFolder, authHeaders, onUnreadCountChange, showToast, syncing, user]
  );

  // Initial load: strictly read Firestore cache (0 IMAP cost!).
  useEffect(() => {
    void loadCachedStatus();
    void loadDrafts();
    void loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Execute pending send countdown (SafirMail Undo Send).
  const executeSendPayload = useCallback(
    async (draft: ComposeState) => {
      if (!user) return;
      setSendingNow(true);
      setErrorMsg(null);
      try {
        const headers = await authHeaders();
        const finalHtml =
          settings?.appendSignature && settings.signatureHtml
            ? `${draft.htmlBody}${settings.signatureHtml}`
            : draft.htmlBody;
        const res = await fetch("/api/v1/admin/mail/send", {
          method: "POST",
          headers,
          body: JSON.stringify({
            to: draft.to,
            cc: draft.cc || undefined,
            bcc: draft.bcc || undefined,
            subject: draft.subject,
            htmlBody: finalHtml,
            inReplyTo: draft.inReplyTo,
            references: draft.references,
            draftId: draft.draftId,
            attachments: draft.attachments.map(({ filename, contentType, contentBase64 }) => ({
              filename,
              contentType,
              contentBase64,
            })),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "E-posta gönderilemedi.");
        showToast("E-posta başarıyla gönderildi.");
        if (draft.draftId) {
          setDrafts((prev) => prev.filter((d) => d.id !== draft.draftId));
        }
        if (activeFolder === "sent") {
          void loadFolderLive("sent");
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Gönderim hatası.");
        setCompose(draft);
      } finally {
        setSendingNow(false);
      }
    },
    [activeFolder, authHeaders, loadFolderLive, settings, showToast, user]
  );

  useEffect(() => {
    if (!pendingSend) return;
    pendingSendTimerRef.current = setInterval(() => {
      setPendingSend((prev) => {
        if (!prev) return null;
        if (prev.secondsLeft <= 1) {
          if (pendingSendTimerRef.current) clearInterval(pendingSendTimerRef.current);
          void executeSendPayload(prev.payload);
          return null;
        }
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
    return () => {
      if (pendingSendTimerRef.current) clearInterval(pendingSendTimerRef.current);
    };
  }, [executeSendPayload, pendingSend?.payload]);

  // Populate contentEditable whenever compose modal opens/switches.
  useEffect(() => {
    if (compose && editorRef.current && editorRef.current.innerHTML !== compose.htmlBody) {
      editorRef.current.innerHTML = compose.htmlBody;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compose?.draftId, Boolean(compose)]);

  const openMessage = useCallback(
    async (item: MailListItem) => {
      setLoadingMessage(true);
      setAllowRemoteImages(false);
      setErrorMsg(null);
      try {
        const headers = await authHeaders();
        const params = new URLSearchParams({
          folder: item.folder || activeFolder,
          markSeen: item.seen ? "0" : "1",
        });
        const res = await fetch(
          `/api/v1/admin/mail/messages/${item.uid}?${params.toString()}`,
          { headers }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "İleti açılamadı.");
        setSelectedMessage(data.message as MailFullMessage);
        if (!item.seen) {
          setMessages((prev) =>
            prev.map((m) => (m.uid === item.uid ? { ...m, seen: true } : m))
          );
          if (activeFolder === "inbox") {
            setSyncState((prev) => {
              if (!prev) return prev;
              const nextUnread = Math.max(0, prev.unreadInbox - 1);
              onUnreadCountChange?.(nextUnread);
              return { ...prev, unreadInbox: nextUnread };
            });
          }
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "İleti okunamadı.");
      } finally {
        setLoadingMessage(false);
      }
    },
    [activeFolder, authHeaders, onUnreadCountChange]
  );

  const runAction = useCallback(
    async (uids: number[], action: MailMessageAction, destination?: string) => {
      if (uids.length === 0 || busyAction) return;
      setBusyAction(true);
      setErrorMsg(null);
      try {
        const headers = await authHeaders();
        const res = await fetch("/api/v1/admin/mail/messages/action", {
          method: "POST",
          headers,
          body: JSON.stringify({
            folder: activeFolder,
            uids,
            action,
            destination,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "İşlem başarısız.");

        if (action === "seen" || action === "unseen") {
          const seen = action === "seen";
          setMessages((prev) =>
            prev.map((m) => (uids.includes(m.uid) ? { ...m, seen } : m))
          );
          setSelectedMessage((prev) =>
            prev && uids.includes(prev.uid) ? { ...prev, seen } : prev
          );
        } else if (action === "flag" || action === "unflag") {
          const flagged = action === "flag";
          setMessages((prev) =>
            prev.map((m) => (uids.includes(m.uid) ? { ...m, flagged } : m))
          );
          setSelectedMessage((prev) =>
            prev && uids.includes(prev.uid) ? { ...prev, flagged } : prev
          );
        } else {
          setMessages((prev) => prev.filter((m) => !uids.includes(m.uid)));
          setSelectedMessage((prev) =>
            prev && uids.includes(prev.uid) ? null : prev
          );
        }
        setSelectedUids([]);
        showToast(
          action === "move"
            ? `${uids.length} ileti taşındı.`
            : action === "delete"
              ? `${uids.length} ileti silindi / çöpe taşındı.`
              : `${uids.length} ileti güncellendi.`
        );
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "İşlem hatası.");
      } finally {
        setBusyAction(false);
      }
    },
    [activeFolder, authHeaders, busyAction, showToast]
  );

  const downloadAttachment = useCallback(
    async (msg: MailFullMessage, index: number, filename: string) => {
      try {
        const headers = await authHeaders();
        const params = new URLSearchParams({
          folder: msg.folder || activeFolder,
          index: String(index),
        });
        const res = await fetch(
          `/api/v1/admin/mail/messages/${msg.uid}/attachment?${params.toString()}`,
          { headers: { Authorization: headers.Authorization || "" } }
        );
        if (!res.ok) throw new Error("Ek dosya indirilemedi.");
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "İndirme hatası.");
      }
    },
    [activeFolder, authHeaders]
  );

  const startNewCompose = useCallback((initial?: Partial<ComposeState>) => {
    setShowTemplatesMenu(false);
    setCompose({
      to: "",
      cc: "",
      bcc: "",
      subject: "",
      htmlBody: "",
      showCcBcc: false,
      attachments: [],
      ...initial,
    });
  }, []);

  const handleReply = useCallback(
    (msg: MailFullMessage, mode: "reply" | "replyAll" | "forward") => {
      const dateStr = formatFullDateTime(msg.date);
      const quoteHeader = `<br/><br/><div style="border-left:3px solid #cbd5e1;padding-left:12px;color:#475569;font-size:13px;"><p><strong>${msg.fromName}</strong> &lt;${msg.fromEmail}&gt; — ${dateStr}:</p>${msg.html}</div>`;
      const subjBase = msg.subject.replace(/^(Re|Fwd|İlt|Ynt):\s*/i, "");
      if (mode === "forward") {
        startNewCompose({
          to: "",
          subject: `İlt: ${subjBase}`,
          htmlBody: quoteHeader,
        });
        return;
      }
      const replyTarget = msg.replyTo || msg.fromEmail;
      const ccList =
        mode === "replyAll" && msg.cc
          ? msg.cc
              .split(",")
              .map((s) => s.trim())
              .filter((s) => s && !s.toLowerCase().includes("info@influnex.com.tr"))
              .join(", ")
          : "";
      startNewCompose({
        to: replyTarget,
        cc: ccList,
        showCcBcc: Boolean(ccList),
        subject: `Ynt: ${subjBase}`,
        htmlBody: quoteHeader,
        inReplyTo: msg.messageId || undefined,
        references: [...msg.references, msg.messageId].filter(Boolean),
      });
    },
    [startNewCompose]
  );

  const handleSaveDraft = useCallback(async () => {
    if (!compose || !user) return;
    setSavingDraft(true);
    try {
      const headers = await authHeaders();
      const id = compose.draftId || `draft_${Date.now()}`;
      const htmlBody = editorRef.current?.innerHTML ?? compose.htmlBody;
      const res = await fetch("/api/v1/admin/mail/drafts", {
        method: "POST",
        headers,
        body: JSON.stringify({
          id,
          to: compose.to,
          cc: compose.cc,
          bcc: compose.bcc,
          subject: compose.subject,
          htmlBody,
          textBody: editorRef.current?.innerText ?? "",
          inReplyTo: compose.inReplyTo,
          references: compose.references,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Taslak kaydedilemedi.");
      setCompose((prev) => (prev ? { ...prev, draftId: id, htmlBody } : prev));
      await loadDrafts();
      showToast("Taslak kaydedildi.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Taslak hatası.");
    } finally {
      setSavingDraft(false);
    }
  }, [authHeaders, compose, loadDrafts, showToast, user]);

  const handleDeleteDraft = useCallback(
    async (id: string) => {
      if (!user) return;
      try {
        const headers = await authHeaders();
        await fetch(`/api/v1/admin/mail/drafts?id=${encodeURIComponent(id)}`, {
          method: "DELETE",
          headers,
        });
        setDrafts((prev) => prev.filter((d) => d.id !== id));
        showToast("Taslak silindi.");
      } catch {
        setErrorMsg("Taslak silinemedi.");
      }
    },
    [authHeaders, showToast, user]
  );

  const handleAttachmentPick = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!compose || files.length === 0) return;
    if (compose.attachments.length + files.length > 5) {
      setErrorMsg("En fazla 5 dosya eki ekleyebilirsiniz.");
      return;
    }
    let total = compose.attachments.reduce((acc, a) => acc + a.size, 0);
    const added: Array<MailComposeAttachmentInput & { size: number }> = [];
    for (const file of files) {
      total += file.size;
      if (total > 10 * 1024 * 1024) {
        setErrorMsg("Toplam ek boyutu 10 MB'ı aşamaz.");
        return;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Dosya okunamadı."));
        reader.readAsDataURL(file);
      });
      const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] || "" : "";
      added.push({
        filename: file.name,
        contentType: file.type || "application/octet-stream",
        contentBase64: base64,
        size: file.size,
      });
    }
    setCompose((prev) =>
      prev ? { ...prev, attachments: [...prev.attachments, ...added] } : prev
    );
  };

  const queueSend = () => {
    if (!compose) return;
    const htmlBody = editorRef.current?.innerHTML ?? compose.htmlBody;
    if (!compose.to.trim()) {
      setErrorMsg("Lütfen en az bir alıcı e-posta adresi girin.");
      return;
    }
    if (!compose.subject.trim()) {
      setErrorMsg("Lütfen bir konu başlığı girin.");
      return;
    }
    const payload: ComposeState = { ...compose, htmlBody };
    setCompose(null);
    setPendingSend({ payload, secondsLeft: 5 });
  };

  const handleFormat = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    if (editorRef.current && compose) {
      setCompose({ ...compose, htmlBody: editorRef.current.innerHTML });
    }
  };

  const allTemplates = useMemo(
    () => [...builtInTemplates, ...settingsCustomTpls],
    [builtInTemplates, settingsCustomTpls]
  );

  const visibleMessages = useMemo(() => {
    if (appliedQuery || activeFolder !== "inbox") return messages;
    return messages.filter((m) => {
      if (filterMode === "unseen" && m.seen) return false;
      if (filterMode === "flagged" && !m.flagged) return false;
      return true;
    });
  }, [activeFolder, appliedQuery, filterMode, messages]);

  const handleSaveSettings = async () => {
    if (!user) return;
    try {
      const headers = await authHeaders();
      const res = await fetch("/api/v1/admin/mail/settings", {
        method: "PUT",
        headers,
        body: JSON.stringify({
          signatureHtml: settingsDraftSig,
          appendSignature: settingsAppendSig,
          customTemplates: settingsCustomTpls,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ayarlar kaydedilemedi.");
      setSettings(data.settings);
      setSettingsOpen(false);
      showToast("E-posta ayarları ve imza kaydedildi.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Ayar hatası.");
    }
  };

  const allSelected =
    visibleMessages.length > 0 && selectedUids.length === visibleMessages.length;

  return (
    <div className="space-y-4">
      {/* Top Summary & Cost-Safe 2h Sync Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Mail size={20} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-900">
                {syncState?.accountEmail || "info@influnex.com.tr"}
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  syncState?.configured === false
                    ? "bg-amber-100 text-amber-800"
                    : syncState?.lastSyncStatus === "ERROR"
                      ? "bg-red-100 text-red-700"
                      : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {syncState?.configured === false
                  ? "Şifre / IMAP bekleniyor"
                  : syncState?.lastSyncStatus === "ERROR"
                    ? "Son tarama hatası"
                    : "SafirMail Modu • Aktif"}
              </span>
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Clock size={12} />
                Son tarama: <strong>{formatFullDateTime(syncState?.lastSyncAt ?? null)}</strong>
              </span>
              <span>
                Sonraki otomatik (2 saatte bir):{" "}
                <strong>{formatFullDateTime(syncState?.nextSyncAt ?? null)}</strong>
              </span>
              <span>
                Gelen: <strong>{syncState?.totalInbox ?? 0}</strong> • Okunmamış:{" "}
                <strong className="text-indigo-700">{syncState?.unreadInbox ?? 0}</strong>
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void runSyncNow(true)}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
          >
            <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
            {syncing ? "Taranıyor..." : "Şimdi Tara"}
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Settings size={14} />
            Ayarlar & İmza
          </button>
          <button
            type="button"
            onClick={() => startNewCompose()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-2xs hover:bg-indigo-700"
          >
            <PenSquare size={14} />
            Yeni E-Posta
          </button>
        </div>
      </div>

      {statusNotice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
          {statusNotice}
        </div>
      ) : null}

      {errorMsg ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)}>
            <X size={14} />
          </button>
        </div>
      ) : null}

      {/* Undo-Send Banner (SafirMail signature feature) */}
      {pendingSend ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-950 px-4 py-3 text-xs font-bold text-white shadow-md">
          <span>
            "{pendingSend.payload.subject}" gönderiliyor… ({pendingSend.secondsLeft} sn)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (pendingSendTimerRef.current) clearInterval(pendingSendTimerRef.current);
                setCompose(pendingSend.payload);
                setPendingSend(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-indigo-950 hover:bg-indigo-50"
            >
              <Undo2 size={14} />
              Geri Al
            </button>
            <button
              type="button"
              onClick={() => {
                if (pendingSendTimerRef.current) clearInterval(pendingSendTimerRef.current);
                const payload = pendingSend.payload;
                setPendingSend(null);
                void executeSendPayload(payload);
              }}
              className="rounded-lg border border-white/30 px-3 py-1.5 text-white hover:bg-white/10"
            >
              Şimdi Gönder
            </button>
          </div>
        </div>
      ) : null}

      {/* Main 3-column SafirMail Layout */}
      <div className="grid min-h-[600px] grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs lg:grid-cols-12">
        {/* Left Folder Sidebar */}
        <aside className="border-b border-slate-200 bg-slate-50 p-3 lg:col-span-2 lg:border-b-0 lg:border-r">
          <div className="flex gap-1.5 overflow-x-auto lg:flex-col lg:overflow-visible">
            {folders.map((folder) => {
              const isActive = activeFolder === folder.id;
              const badge =
                folder.role === "drafts"
                  ? drafts.length
                  : folder.role === "inbox"
                    ? syncState?.unreadInbox ?? folder.unseen
                    : folder.unseen;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => {
                    setActiveFolder(folder.id);
                    setSelectedMessage(null);
                    setSelectedUids([]);
                    setAppliedQuery("");
                    setSearchInput("");
                    if (folder.id === "inbox") {
                      void loadCachedStatus();
                    } else if (folder.id === "drafts") {
                      void loadDrafts();
                    } else {
                      void loadFolderLive(folder.path, { query: "", mode: filterMode });
                    }
                  }}
                  className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-bold transition lg:w-full ${
                    isActive
                      ? "bg-indigo-600 text-white"
                      : "text-slate-700 hover:bg-slate-200/70"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {renderFolderIcon(folder.role)}
                    <span className="whitespace-nowrap">{folder.name}</span>
                  </span>
                  {badge > 0 ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                        isActive ? "bg-white/20 text-white" : "bg-indigo-100 text-indigo-800"
                      }`}
                    >
                      {badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <p className="mt-4 hidden rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] leading-relaxed text-slate-500 lg:block">
            Ekstra maliyet oluşmaması için gelen kutusu <strong>2 saatte bir</strong> hafif başlık taramasıyla önbelleğe alınır. İleti gövdesi yalnızca tıkladığınızda indirilir.
          </p>
        </aside>

        {/* Center Message List */}
        <section className="flex flex-col border-b border-slate-200 lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="space-y-2 border-b border-slate-200 p-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setAppliedQuery(searchInput.trim());
                void loadFolderLive(activeFolder, {
                  query: searchInput.trim(),
                  mode: filterMode,
                });
              }}
              className="flex gap-1.5"
            >
              <div className="relative flex-1">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Konu, gönderen veya içerik ara..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-indigo-600 focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
              >
                Ara
              </button>
            </form>

            {activeFolder !== "drafts" ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 text-[11px] font-bold">
                  {(
                    [
                      ["all", "Tümü"],
                      ["unseen", "Okunmadı"],
                      ["flagged", "Yıldızlı"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setFilterMode(key);
                        if (activeFolder !== "inbox" || appliedQuery) {
                          void loadFolderLive(activeFolder, {
                            query: appliedQuery,
                            mode: key,
                          });
                        }
                      }}
                      className={`rounded-lg px-2 py-1 ${
                        filterMode === key
                          ? "bg-indigo-100 text-indigo-800"
                          : "text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void loadFolderLive(activeFolder)}
                  className="text-[11px] font-bold text-indigo-600 hover:underline"
                >
                  Canlı Yükle
                </button>
              </div>
            ) : null}

            {/* Bulk Toolbar */}
            {selectedUids.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-indigo-50 p-2 text-[11px] font-bold text-indigo-900">
                <span>{selectedUids.length} seçili</span>
                <button
                  type="button"
                  onClick={() => void runAction(selectedUids, "seen")}
                  className="rounded-md bg-white px-2 py-1 hover:bg-indigo-100"
                >
                  Okundu
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(selectedUids, "unseen")}
                  className="rounded-md bg-white px-2 py-1 hover:bg-indigo-100"
                >
                  Okunmadı
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(selectedUids, "flag")}
                  className="rounded-md bg-white px-2 py-1 hover:bg-indigo-100"
                >
                  Yıldız
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(selectedUids, "move", "archive")}
                  className="rounded-md bg-white px-2 py-1 hover:bg-indigo-100"
                >
                  Arşivle
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(selectedUids, "move", "spam")}
                  className="rounded-md bg-white px-2 py-1 text-amber-700 hover:bg-amber-50"
                >
                  Spam
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(selectedUids, "delete")}
                  className="rounded-md bg-white px-2 py-1 text-red-600 hover:bg-red-50"
                >
                  Sil
                </button>
              </div>
            ) : null}
          </div>

          <div className="max-h-[540px] flex-1 overflow-y-auto divide-y divide-slate-100">
            {activeFolder === "drafts" ? (
              drafts.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Kayıtlı taslak bulunmuyor.
                </div>
              ) : (
                drafts.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-start justify-between gap-2 p-3 hover:bg-slate-50"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        startNewCompose({
                          draftId: d.id,
                          to: d.to,
                          cc: d.cc,
                          bcc: d.bcc,
                          subject: d.subject,
                          htmlBody: d.htmlBody,
                          showCcBcc: Boolean(d.cc || d.bcc),
                          inReplyTo: d.inReplyTo,
                          references: d.references,
                        })
                      }
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-bold text-slate-900">
                        {d.subject || "(Konusuz Taslak)"}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {d.to || "Alıcı seçilmedi"}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteDraft(d.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="Taslağı sil"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))
              )
            ) : loadingList ? (
              <div className="flex items-center justify-center gap-2 p-10 text-xs font-semibold text-slate-500">
                <Loader2 size={16} className="animate-spin" />
                E-postalar yükleniyor…
              </div>
            ) : visibleMessages.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Bu görünümde e-posta yok.
                {activeFolder === "inbox" && !syncState?.lastSyncAt ? (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => void runSyncNow(true)}
                      className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white"
                    >
                      İlk Taramayı Başlat
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 bg-slate-50/70 px-3 py-1.5 text-[11px] text-slate-500">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) =>
                      setSelectedUids(
                        e.target.checked ? visibleMessages.map((m) => m.uid) : []
                      )
                    }
                    aria-label="Tümünü seç"
                  />
                  <span>Tümünü seç ({visibleMessages.length})</span>
                </div>
                {visibleMessages.map((item) => {
                  const selected = selectedMessage?.uid === item.uid;
                  const checked = selectedUids.includes(item.uid);
                  return (
                    <div
                      key={`${item.folder}:${item.uid}`}
                      className={`flex items-start gap-2.5 p-3 transition ${
                        selected
                          ? "bg-indigo-100 ring-1 ring-inset ring-indigo-500"
                          : !item.seen
                            ? "bg-white hover:bg-slate-100"
                            : "bg-slate-50 hover:bg-slate-100"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="mt-1 shrink-0"
                        checked={checked}
                        onChange={(e) =>
                          setSelectedUids((prev) =>
                            e.target.checked
                              ? [...prev, item.uid]
                              : prev.filter((id) => id !== item.uid)
                          )
                        }
                        aria-label={`${item.subject} seç`}
                      />
                      <button
                        type="button"
                        onClick={() => void openMessage(item)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                      >
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-indigo-700 text-[11px] font-extrabold text-white">
                          {extractInitials(item.fromName || item.fromEmail)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`truncate text-xs ${
                                !item.seen
                                  ? "font-extrabold text-slate-950"
                                  : "font-semibold text-slate-700"
                              }`}
                            >
                              {!item.seen ? (
                                <span className="mr-1.5 inline-block size-2 rounded-full bg-indigo-600 align-middle" />
                              ) : null}
                              {item.fromName}
                            </span>
                            <span className="shrink-0 text-[10px] text-slate-500">
                              {formatRelativeDate(item.date)}
                            </span>
                          </div>
                          <p
                            className={`mt-0.5 truncate text-xs ${
                              !item.seen ? "font-bold text-slate-900" : "text-slate-600"
                            }`}
                          >
                            {item.subject}
                          </p>
                          <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-400">
                            {item.hasAttachments ? (
                              <span className="inline-flex items-center gap-0.5 text-slate-500">
                                <Paperclip size={11} /> Ek
                              </span>
                            ) : null}
                            {item.auth && item.auth.spf === "pass" && item.auth.dmarc === "pass" ? (
                              <span className="inline-flex items-center gap-0.5 text-emerald-700">
                                <ShieldCheck size={11} /> Doğrulandı
                              </span>
                            ) : item.auth && (item.auth.spf === "fail" || item.auth.dmarc === "fail") ? (
                              <span className="inline-flex items-center gap-0.5 text-red-600">
                                <ShieldAlert size={11} /> Riskli
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void runAction([item.uid], item.flagged ? "unflag" : "flag")
                        }
                        className="mt-0.5 shrink-0 p-1 text-slate-600 hover:text-amber-600"
                        aria-label="Yıldızla"
                      >
                        <Star
                          size={14}
                          className={
                            item.flagged ? "fill-amber-500 text-amber-600" : ""
                          }
                        />
                      </button>
                    </div>
                  );
                })}
                {nextCursorUid ? (
                  <div className="p-3 text-center">
                    <button
                      type="button"
                      onClick={() =>
                        void loadFolderLive(activeFolder, { cursor: nextCursorUid })
                      }
                      className="rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Daha Fazla Yükle
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </section>

        {/* Right Reader Pane */}
        <article className="flex flex-col lg:col-span-6">
          {loadingMessage ? (
            <div className="flex flex-1 items-center justify-center gap-2 p-12 text-xs font-semibold text-slate-500">
              <Loader2 size={18} className="animate-spin" />
              İleti içeriği indiriliyor…
            </div>
          ) : !selectedMessage ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-12 text-center text-slate-400">
              <MailOpen size={36} strokeWidth={1.5} />
              <p className="text-sm font-bold text-slate-600">
                Okumak için bir e-posta seçin
              </p>
              <p className="max-w-xs text-xs text-slate-500">
                Takip pikselleri ve dış görseller gizlilik için varsayılan olarak engellenir.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-3 border-b border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-extrabold text-slate-900">
                      {selectedMessage.subject}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      <strong>{selectedMessage.fromName}</strong>{" "}
                      <span className="text-slate-400">
                        &lt;{selectedMessage.fromEmail}&gt;
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Alıcı: {selectedMessage.to || "info@influnex.com.tr"}
                      {selectedMessage.cc ? ` • CC: ${selectedMessage.cc}` : ""}
                      {" • "}
                      {formatFullDateTime(selectedMessage.date)}
                    </p>
                  </div>
                  {selectedMessage.auth ? (
                    <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                      <span
                        className={`rounded-md px-2 py-0.5 ${
                          selectedMessage.auth.spf === "pass"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        SPF: {selectedMessage.auth.spf.toUpperCase()}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 ${
                          selectedMessage.auth.dkim === "pass"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        DKIM: {selectedMessage.auth.dkim.toUpperCase()}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 ${
                          selectedMessage.auth.dmarc === "pass"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        DMARC: {selectedMessage.auth.dmarc.toUpperCase()}
                      </span>
                    </div>
                  ) : null}
                </div>

                {/* Message Action Toolbar */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleReply(selectedMessage, "reply")}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                  >
                    <Reply size={13} /> Yanıtla
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReply(selectedMessage, "replyAll")}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <ReplyAll size={13} /> Tümü
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReply(selectedMessage, "forward")}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Forward size={13} /> İlet
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(
                        [selectedMessage.uid],
                        selectedMessage.flagged ? "unflag" : "flag"
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Star
                      size={13}
                      className={
                        selectedMessage.flagged ? "fill-amber-400 text-amber-400" : ""
                      }
                    />
                    {selectedMessage.flagged ? "Yıldızı Kaldır" : "Yıldızla"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction([selectedMessage.uid], "unseen")
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <CheckCheck size={13} /> Okunmadı Yap
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction([selectedMessage.uid], "move", "archive")
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <Archive size={13} /> Arşivle
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction([selectedMessage.uid], "move", "spam")
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-800 hover:bg-amber-100"
                  >
                    <AlertOctagon size={13} /> Spam
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction([selectedMessage.uid], "delete")
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 size={13} /> Sil
                  </button>
                </div>

                {/* Tracking Pixel / Remote Images Banner */}
                {selectedMessage.hasRemoteImages && !allowRemoteImages ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <span>
                      Gizliliğiniz için bu iletideki dış görseller (takip pikselleri) engellendi.
                    </span>
                    <button
                      type="button"
                      onClick={() => setAllowRemoteImages(true)}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-800"
                    >
                      <Eye size={12} /> Resimleri Göster
                    </button>
                  </div>
                ) : null}

                {/* Attachments */}
                {selectedMessage.attachments.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {selectedMessage.attachments.map((att) => (
                      <button
                        key={`${selectedMessage.uid}-${att.index}`}
                        type="button"
                        onClick={() =>
                          void downloadAttachment(
                            selectedMessage,
                            att.index,
                            att.filename
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50"
                      >
                        <Paperclip size={13} />
                        <span className="max-w-[180px] truncate">{att.filename}</span>
                        <span className="text-[10px] text-slate-400">
                          ({formatBytes(att.size)})
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="flex-1 bg-white">
                <iframe
                  title={selectedMessage.subject}
                  sandbox="allow-popups allow-popups-to-escape-sandbox"
                  srcDoc={buildSandboxedEmailDoc(
                    selectedMessage.html,
                    allowRemoteImages
                  )}
                  className="h-[460px] w-full border-0"
                />
              </div>
            </>
          )}
        </article>
      </div>

      {/* Compose Modal */}
      {compose ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-950 px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <PenSquare size={16} className="text-emerald-400" />
                <span className="text-sm font-bold">
                  Yeni E-Posta ({syncState?.accountEmail || "info@influnex.com.tr"})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCompose(null)}
                className="rounded-lg p-1 text-slate-300 hover:bg-white/10"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-4 text-xs">
              <div className="flex items-center gap-2">
                <label className="w-12 font-bold text-slate-500">Alıcı</label>
                <input
                  list="influnex-mail-contacts"
                  type="text"
                  value={compose.to}
                  onChange={(e) => setCompose({ ...compose, to: e.target.value })}
                  placeholder="ornek@marka.com (virgülle birden fazla)"
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
                <datalist id="influnex-mail-contacts">
                  {contacts.map((c) => (
                    <option key={c.email} value={c.email}>
                      {c.name}
                    </option>
                  ))}
                </datalist>
                <button
                  type="button"
                  onClick={() =>
                    setCompose({ ...compose, showCcBcc: !compose.showCcBcc })
                  }
                  className="rounded-lg px-2 py-1 font-bold text-indigo-600 hover:bg-indigo-50"
                >
                  CC/BCC
                </button>
              </div>

              {compose.showCcBcc ? (
                <>
                  <div className="flex items-center gap-2">
                    <label className="w-12 font-bold text-slate-500">CC</label>
                    <input
                      type="text"
                      value={compose.cc}
                      onChange={(e) => setCompose({ ...compose, cc: e.target.value })}
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="w-12 font-bold text-slate-500">BCC</label>
                    <input
                      type="text"
                      value={compose.bcc}
                      onChange={(e) => setCompose({ ...compose, bcc: e.target.value })}
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs focus:border-indigo-600 focus:outline-none"
                    />
                  </div>
                </>
              ) : null}

              <div className="flex items-center gap-2">
                <label className="w-12 font-bold text-slate-500">Konu</label>
                <input
                  type="text"
                  value={compose.subject}
                  onChange={(e) =>
                    setCompose({ ...compose, subject: e.target.value })
                  }
                  placeholder="E-posta konusu"
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
              </div>

              {/* Formatting & Template Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5">
                <div className="flex flex-wrap items-center gap-1">
                  <button type="button" onClick={() => handleFormat("bold")} className="rounded-lg p-1.5 hover:bg-slate-200" title="Kalın"><Bold size={14} /></button>
                  <button type="button" onClick={() => handleFormat("italic")} className="rounded-lg p-1.5 hover:bg-slate-200" title="İtalik"><Italic size={14} /></button>
                  <button type="button" onClick={() => handleFormat("underline")} className="rounded-lg p-1.5 hover:bg-slate-200" title="Altı çizili"><Underline size={14} /></button>
                  <button type="button" onClick={() => handleFormat("insertUnorderedList")} className="rounded-lg p-1.5 hover:bg-slate-200" title="Liste"><List size={14} /></button>
                  <button
                    type="button"
                    onClick={() => {
                      const url = window.prompt("Bağlantı URL'si (https://...):");
                      if (url && /^https?:\/\//i.test(url)) {
                        handleFormat("createLink", url);
                      }
                    }}
                    className="rounded-lg p-1.5 hover:bg-slate-200"
                    title="Bağlantı Ekle"
                  >
                    <Link2 size={14} />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => void handleAttachmentPick(e)}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                  >
                    <Paperclip size={13} /> Ek Ekle
                  </button>
                </div>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowTemplatesMenu((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-800 hover:bg-indigo-100"
                  >
                    <FileText size={13} /> Şablon Seç
                  </button>
                  {showTemplatesMenu ? (
                    <div className="absolute right-0 top-8 z-20 w-72 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                      {allTemplates.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            if (editorRef.current) {
                              editorRef.current.innerHTML = tpl.htmlBody;
                            }
                            setCompose((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    subject: prev.subject || tpl.subject,
                                    htmlBody: tpl.htmlBody,
                                  }
                                : prev
                            );
                            setShowTemplatesMenu(false);
                          }}
                          className="block w-full rounded-lg px-2.5 py-2 text-left hover:bg-indigo-50"
                        >
                          <p className="text-xs font-bold text-slate-900">
                            {tpl.name}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {tpl.category}
                          </p>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>

              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                onInput={() => {
                  if (editorRef.current && compose) {
                    setCompose({
                      ...compose,
                      htmlBody: editorRef.current.innerHTML,
                    });
                  }
                }}
                className="min-h-[210px] rounded-xl border border-slate-200 bg-white p-3 text-sm leading-relaxed text-slate-900 focus:border-indigo-600 focus:outline-none"
              />

              {compose.attachments.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {compose.attachments.map((att, idx) => (
                    <span
                      key={`${att.filename}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                    >
                      <Paperclip size={12} /> {att.filename} ({formatBytes(att.size)})
                      <button
                        type="button"
                        onClick={() =>
                          setCompose((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  attachments: prev.attachments.filter((_, i) => i !== idx),
                                }
                              : prev
                          )
                        }
                        className="text-slate-400 hover:text-red-600"
                      >
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}

              {settings?.appendSignature ? (
                <p className="text-[11px] text-slate-500">
                  Kurumsal InfluNex imzanız gönderim sırasında otomatik eklenir.
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3">
              <button
                type="button"
                onClick={() => void handleSaveDraft()}
                disabled={savingDraft}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
              >
                <Check size={14} />
                {savingDraft ? "Kaydediliyor..." : "Taslak Kaydet"}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCompose(null)}
                  className="rounded-xl px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200"
                >
                  Vazgeç
                </button>
                <button
                  type="button"
                  onClick={queueSend}
                  disabled={sendingNow}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
                >
                  <Send size={14} /> Gönder (5 sn Geri Al)
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Settings & Signature Modal */}
      {settingsOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                Posta Kutusu Ayarları & Kurumsal İmza
              </h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="font-bold text-slate-900">Sunucu & Zamanlama (Salt-Okunur)</p>
                <p className="mt-1 text-slate-600">
                  Hesap: <strong>{syncState?.accountEmail || "info@influnex.com.tr"}</strong> •
                  IMAP: <strong>{syncState?.imapHost || "mail.kurumsaleposta.com"}:{syncState?.imapPort || 993}</strong> •
                  SMTP: <strong>{syncState?.smtpHost || "mail.kurumsaleposta.com"}:{syncState?.smtpPort || 465}</strong>
                </p>
                <p className="mt-0.5 text-slate-500">
                  Şifre güvenle Google Cloud Secret Manager üzerinde tutulur ve arayüzde gösterilmez. Otomatik tarama Cloud Scheduler ile <strong>her 2 saatte bir</strong> çalışır.
                </p>
              </div>

              <label className="flex items-center gap-2 font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={settingsAppendSig}
                  onChange={(e) => setSettingsAppendSig(e.target.checked)}
                />
                Gönderilen e-postalara kurumsal imzayı otomatik ekle
              </label>

              <div>
                <label className="block font-bold text-slate-700">
                  İmza HTML Kodu
                </label>
                <textarea
                  rows={5}
                  value={settingsDraftSig}
                  onChange={(e) => setSettingsDraftSig(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 p-2.5 font-mono text-[11px] focus:border-indigo-600 focus:outline-none"
                />
              </div>

              <div className="space-y-2 border-t border-slate-200 pt-3">
                <p className="font-bold text-slate-900">Özel Şablon Ekle</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={newTplName}
                    onChange={(e) => setNewTplName(e.target.value)}
                    placeholder="Şablon adı"
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={newTplSubject}
                    onChange={(e) => setNewTplSubject(e.target.value)}
                    placeholder="Varsayılan konu"
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
                <textarea
                  rows={3}
                  value={newTplBody}
                  onChange={(e) => setNewTplBody(e.target.value)}
                  placeholder="Şablon HTML veya düz metin..."
                  className="w-full rounded-lg border border-slate-300 p-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newTplName.trim() || !newTplBody.trim()) return;
                    setSettingsCustomTpls((prev) => [
                      ...prev,
                      {
                        id: `custom_${Date.now()}`,
                        name: newTplName.trim(),
                        subject: newTplSubject.trim(),
                        htmlBody: newTplBody.includes("<")
                          ? newTplBody
                          : `<p>${newTplBody.replace(/\n/g, "<br/>")}</p>`,
                        category: "Özel",
                      },
                    ]);
                    setNewTplName("");
                    setNewTplSubject("");
                    setNewTplBody("");
                  }}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white"
                >
                  + Şablon Ekle
                </button>
                {settingsCustomTpls.length > 0 ? (
                  <div className="space-y-1 pt-2">
                    {settingsCustomTpls.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5"
                      >
                        <span className="font-semibold text-slate-800">{t.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setSettingsCustomTpls((prev) =>
                              prev.filter((item) => item.id !== t.id)
                            )
                          }
                          className="text-red-600 hover:underline"
                        >
                          Sil
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700"
              >
                Kapat
              </button>
              <button
                type="button"
                onClick={() => void handleSaveSettings()}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
              >
                Kaydet
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
