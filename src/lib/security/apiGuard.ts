/**
 * API MUTATION SECURITY GUARD (Audit P0-1 & P1-5)
 * Enforces Role-Based Access Control (RBAC) via verified Firebase ID Tokens,
 * Origin/CSRF verification, per-address and per-account rate limiting, and append-only
 * audit logging persisted to `influnex_adminAuditLogs`.
 */

import type { UserRole } from "../types/domain";
import { isSuperAdminEmail } from "../auth/roles";
import { redactSensitiveLogData } from "./rbac";
import {
  FirebaseAdminConfigurationError,
  getInfluNexAdminServices,
} from "../firebase/admin";
import { INFLUNEX_TENANT_ID } from "../firebase/isolation";
import {
  allowClientRequest,
  createRateLimiter,
  getClientRateKeys,
} from "./rateLimit";

export interface ApiMutationAuditRecord {
  id: string;
  endpoint: string;
  actorUid: string;
  actorRole: UserRole;
  action: string;
  ipKey: string;
  createdAt: string;
  metadata: Record<string, unknown>;
}

export type ApiMutationVerification =
  | {
      allowed: true;
      actorUid: string;
      actorRole: UserRole;
      emailVerified: boolean;
    }
  | {
      allowed: false;
      status: number;
      error: string;
    };

const RATE_WINDOW_MS = 60_000;
const MAX_IN_MEMORY_AUDIT_ENTRIES = 200;
const mutationLimiter = createRateLimiter();
const mutationAuditTrail: ApiMutationAuditRecord[] = [];

export function resetApiRateLimitBuckets(): void {
  mutationLimiter.reset();
}

/** Verifies a signed Firebase ID token from Authorization Bearer header without running CSRF Origin or rate-limit mutation checks. */
export async function verifyApiTokenRequest(
  req: Request,
  options?: {
    allowedRoles?: UserRole[];
    requireVerifiedEmail?: boolean;
  }
): Promise<ApiMutationVerification> {
  const authorization = req.headers.get("authorization") || "";
  const idToken = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : "";
  if (!idToken) {
    return {
      allowed: false,
      status: 401,
      error: "AUTHENTICATION_REQUIRED",
    };
  }

  let auth;
  try {
    auth = getInfluNexAdminServices().auth;
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return {
        allowed: false,
        status: 503,
        error: "AUTHENTICATION_SERVICE_UNAVAILABLE",
      };
    }
    console.error("[API_AUTH_ADMIN_INIT_FAILED]", error);
    return {
      allowed: false,
      status: 500,
      error: "INTERNAL_ERROR",
    };
  }

  let decodedToken;
  try {
    decodedToken = await auth.verifyIdToken(idToken, true);
  } catch {
    return {
      allowed: false,
      status: 401,
      error: "INVALID_AUTHENTICATION_TOKEN",
    };
  }

  const actorUid = decodedToken.uid;
  const isSuperAdmin = isSuperAdminEmail(decodedToken.email);
  const actorRole: UserRole | undefined = isSuperAdmin
    ? "ADMIN"
    : (decodedToken.role as UserRole | undefined);

  const mustVerifyEmail =
    isSuperAdmin ||
    actorRole === "ADMIN" ||
    options?.requireVerifiedEmail === true;

  if (mustVerifyEmail && decodedToken.email_verified !== true) {
    return {
      allowed: false,
      status: 403,
      error: "VERIFIED_EMAIL_REQUIRED",
    };
  }

  if (
    actorRole !== "ADVERTISER" &&
    actorRole !== "CREATOR" &&
    actorRole !== "ADMIN"
  ) {
    return {
      allowed: false,
      status: 403,
      error: "ACCOUNT_ROLE_REQUIRED",
    };
  }

  // SuperAdmin (ADMIN / configured superadmin emails) has universal access across all endpoints
  if (
    options?.allowedRoles &&
    actorRole !== "ADMIN" &&
    !options.allowedRoles.includes(actorRole)
  ) {
    return {
      allowed: false,
      status: 403,
      error: "RBAC_FORBIDDEN",
    };
  }

  return {
    allowed: true,
    actorUid,
    actorRole,
    emailVerified: decodedToken.email_verified === true,
  };
}

export async function verifyApiMutationRequest(
  req: Request,
  options: {
    endpoint: string;
    action: string;
    allowedRoles: UserRole[];
    maxRequestsPerMinute?: number;
  }
): Promise<ApiMutationVerification> {
  // 1. Origin / CSRF header check when Origin is present
  const origin = req.headers.get("origin");
  if (origin) {
    const allowedOrigins = [
      "https://www.influnex.com.tr",
      "https://influnex.com.tr",
      "https://influnex.web.app",
      "https://karacateknik-b202f.web.app",
      "http://localhost:3000",
    ];
    if (!allowedOrigins.includes(origin)) {
      return {
        allowed: false,
        status: 403,
        error: "CSRF_ORIGIN_MISMATCH",
      };
    }
  }

  // 2. Rate limit by network address before spending work on token verification
  const limit = options.maxRequestsPerMinute ?? 30;
  const rateLimited: ApiMutationVerification = {
    allowed: false,
    status: 429,
    error: "RATE_LIMIT_EXCEEDED",
  };
  if (
    !allowClientRequest(
      mutationLimiter,
      options.endpoint,
      getClientRateKeys(req),
      limit,
      RATE_WINDOW_MS
    )
  ) {
    return rateLimited;
  }

  // 3. Require signed Firebase ID token (Never trust unverified x-actor-uid headers)
  const verification = await verifyApiTokenRequest(req, {
    allowedRoles: options.allowedRoles,
  });
  if (!verification.allowed) return verification;

  // 4. Rate limit by verified account, which a forged address header cannot change
  if (
    !mutationLimiter.allow(
      `${options.endpoint}:uid:${verification.actorUid}`,
      limit,
      RATE_WINDOW_MS
    )
  ) {
    return rateLimited;
  }

  return verification;
}

export function appendApiMutationAuditLog(params: {
  endpoint: string;
  actorUid: string;
  actorRole: UserRole;
  action: string;
  ipKey?: string;
  metadata?: Record<string, unknown>;
}): ApiMutationAuditRecord {
  const entry: ApiMutationAuditRecord = {
    id: `aud_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`,
    endpoint: params.endpoint,
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    action: params.action,
    ipKey: params.ipKey || "local",
    createdAt: new Date().toISOString(),
    metadata: redactSensitiveLogData(params.metadata || {}),
  };
  mutationAuditTrail.push(Object.freeze(entry));
  if (mutationAuditTrail.length > MAX_IN_MEMORY_AUDIT_ENTRIES) {
    mutationAuditTrail.splice(
      0,
      mutationAuditTrail.length - MAX_IN_MEMORY_AUDIT_ENTRIES
    );
  }
  return entry;
}

/**
 * Records a mutation in the durable audit log. A failed audit write is logged
 * but never fails the request whose mutation has already been committed.
 */
export async function recordApiMutationAudit(
  params: Parameters<typeof appendApiMutationAuditLog>[0]
): Promise<ApiMutationAuditRecord> {
  const entry = appendApiMutationAuditLog(params);
  try {
    const db = getInfluNexAdminServices().firestore;
    if (typeof db?.collection !== "function") return entry;
    await db
      .collection("influnex_adminAuditLogs")
      .doc(entry.id)
      .set({
        ...entry,
        // JSON round trip drops undefined values, which Firestore rejects.
        metadata: JSON.parse(JSON.stringify(entry.metadata)) as Record<
          string,
          unknown
        >,
        tenantId: INFLUNEX_TENANT_ID,
      });
  } catch (error) {
    console.error("[API_AUDIT_PERSIST_FAILED]", entry.action, error);
  }
  return entry;
}

export function getApiMutationAuditTrail(): ApiMutationAuditRecord[] {
  return [...mutationAuditTrail];
}
