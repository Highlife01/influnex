import { timingSafeEqual } from "node:crypto";
import { verifyApiTokenRequest } from "@/lib/security/apiGuard";

export type MailAuthResult =
  | { allowed: true; actorUid: string; actorRole: "ADMIN" | "SCHEDULER" }
  | { allowed: false; status: number; error: string };

export async function verifyAdminMailRequest(
  req: Request
): Promise<MailAuthResult> {
  const verified = await verifyApiTokenRequest(req, {
    allowedRoles: ["ADMIN"],
    requireVerifiedEmail: true,
  });
  if (!verified.allowed) {
    return verified;
  }
  return {
    allowed: true,
    actorUid: verified.actorUid,
    actorRole: "ADMIN",
  };
}

function constantTimeBearerMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || a.length === 0) return false;
  return timingSafeEqual(a, b);
}

/**
 * Allows either a verified ADMIN Firebase ID token (manual dashboard sync)
 * or the Cloud Scheduler bearer secret stored in `MAIL_SYNC_SECRET`.
 */
export async function verifyMailSyncRequest(
  req: Request
): Promise<MailAuthResult> {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length).trim()
    : "";
  const expectedSecret = (process.env.MAIL_SYNC_SECRET || "").trim();

  if (expectedSecret && token && constantTimeBearerMatch(token, expectedSecret)) {
    return {
      allowed: true,
      actorUid: "system:mail-sync-scheduler",
      actorRole: "SCHEDULER",
    };
  }

  return verifyAdminMailRequest(req);
}
