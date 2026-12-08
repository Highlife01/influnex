import nodemailer, { type Transporter } from "nodemailer";

export type SmtpSenderAlias = "info" | "admin";

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function getSmtpConfig(sender: SmtpSenderAlias): SmtpConfig {
  const host = (
    process.env.INFLUNEX_SMTP_HOST || "mail.kurumsaleposta.com"
  ).trim();
  const port = Number(process.env.INFLUNEX_SMTP_PORT || "465");
  const secure =
    (process.env.INFLUNEX_SMTP_SECURE || "").trim().toLowerCase() === "false"
      ? false
      : port === 465;

  const user =
    sender === "admin"
      ? (process.env.INFLUNEX_SMTP_ADMIN_USER || "admin@influnex.com.tr").trim()
      : (process.env.INFLUNEX_SMTP_USER || "info@influnex.com.tr").trim();

  // Admin mailbox uses INFLUNEX_SMTP_ADMIN_PASS when explicitly set, otherwise shares INFLUNEX_SMTP_PASS.
  const pass =
    sender === "admin"
      ? (
          process.env.INFLUNEX_SMTP_ADMIN_PASS ||
          process.env.INFLUNEX_SMTP_PASS ||
          ""
        ).trim()
      : (process.env.INFLUNEX_SMTP_PASS || "").trim();

  return { host, port, secure, user, pass };
}

export function createSmtpTransporter(sender: SmtpSenderAlias): {
  transporter: Transporter;
  user: string;
} | null {
  const config = getSmtpConfig(sender);
  if (!config.user || !config.pass) {
    return null;
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.pass },
    connectionTimeout: 12_000,
    greetingTimeout: 12_000,
    socketTimeout: 15_000,
  });

  return { transporter, user: config.user };
}
