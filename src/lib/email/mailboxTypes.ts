export type MailFolderRole =
  | "inbox"
  | "sent"
  | "drafts"
  | "archive"
  | "spam"
  | "trash"
  | "custom";

export interface MailFolderSummary {
  id: string;
  path: string;
  name: string;
  role: MailFolderRole;
  total: number;
  unseen: number;
}

export interface MailAuthStatus {
  spf: "pass" | "fail" | "softfail" | "neutral" | "none";
  dkim: "pass" | "fail" | "none";
  dmarc: "pass" | "fail" | "none";
}

export interface MailListItem {
  uid: number;
  folder: string;
  messageId: string;
  subject: string;
  fromName: string;
  fromEmail: string;
  to: string;
  date: string;
  seen: boolean;
  flagged: boolean;
  hasAttachments: boolean;
  preview: string;
  auth?: MailAuthStatus;
}

export interface MailAttachmentMeta {
  index: number;
  filename: string;
  contentType: string;
  size: number;
  cid?: string;
  inline: boolean;
}

export interface MailFullMessage extends MailListItem {
  cc: string;
  replyTo: string;
  references: string[];
  html: string;
  text: string;
  hasRemoteImages: boolean;
  attachments: MailAttachmentMeta[];
}

export interface MailDraftRecord {
  id: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  inReplyTo?: string;
  references?: string[];
  updatedAt: string;
}

export interface MailTemplateRecord {
  id: string;
  name: string;
  subject: string;
  htmlBody: string;
  category: string;
}

export interface MailSettingsRecord {
  signatureHtml: string;
  appendSignature: boolean;
  customTemplates: MailTemplateRecord[];
  updatedAt: string;
}

export interface MailSyncState {
  accountEmail: string;
  imapHost: string;
  imapPort: number;
  smtpHost: string;
  smtpPort: number;
  configured: boolean;
  lastSyncAt: string | null;
  nextSyncAt: string | null;
  syncIntervalMinutes: number;
  lastSyncStatus: "OK" | "ERROR" | "NEVER";
  lastSyncError: string | null;
  lastSyncDurationMs: number | null;
  totalInbox: number;
  unreadInbox: number;
  unreadSpam: number;
  lastSeenUid: number;
  newMessagesInLastSync: number;
}

export interface MailStatusPayload {
  state: MailSyncState;
  cachedMessages: MailListItem[];
  folders: MailFolderSummary[];
}

export interface MailComposeAttachmentInput {
  filename: string;
  contentType: string;
  contentBase64: string;
}

export type MailMessageAction =
  | "seen"
  | "unseen"
  | "flag"
  | "unflag"
  | "move"
  | "delete";
