import type { UserRole } from "../types/domain";

export const SUPER_ADMIN_EMAIL = "cebrailkara@gmail.com";

export const SUPER_ADMIN_EMAILS = [
  "cebrailkara@gmail.com",
  "guldanekoc04@gmail.com",
] as const;

type AccountRole = Extract<UserRole, "ADVERTISER" | "CREATOR">;

function parseConfiguredSuperAdminEmails(configured?: string): string[] {
  if (!configured) return [];
  return configured
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function isSuperAdminEmail(
  email?: string | null,
  configuredSuperAdminEmail: string = SUPER_ADMIN_EMAIL
): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  if ((SUPER_ADMIN_EMAILS as readonly string[]).includes(normalized)) {
    return true;
  }
  return parseConfiguredSuperAdminEmails(configuredSuperAdminEmail).includes(
    normalized
  );
}

export function resolveAccountRole(input: {
  email: string;
  superAdminEmail?: string;
  storedRole: unknown;
  requestedRole: AccountRole;
}): UserRole {
  if (isSuperAdminEmail(input.email, input.superAdminEmail || SUPER_ADMIN_EMAIL)) {
    return "ADMIN";
  }

  if (input.storedRole === "ADVERTISER" || input.storedRole === "CREATOR") {
    return input.storedRole;
  }

  return input.requestedRole;
}
