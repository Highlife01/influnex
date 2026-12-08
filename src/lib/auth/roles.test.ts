import { describe, expect, it } from "vitest";
import {
  SUPER_ADMIN_EMAIL,
  SUPER_ADMIN_EMAILS,
  isSuperAdminEmail,
  resolveAccountRole,
} from "./roles";

describe("resolveAccountRole & SuperAdmin", () => {
  const superAdminEmail = SUPER_ADMIN_EMAIL;

  it("identifies cebrailkara@gmail.com and guldanekoc04@gmail.com as SuperAdmin case-insensitively", () => {
    expect(SUPER_ADMIN_EMAIL).toBe("cebrailkara@gmail.com");
    expect(SUPER_ADMIN_EMAILS).toContain("cebrailkara@gmail.com");
    expect(SUPER_ADMIN_EMAILS).toContain("guldanekoc04@gmail.com");
    expect(isSuperAdminEmail("cebrailkara@gmail.com")).toBe(true);
    expect(isSuperAdminEmail("  CebrailKara@GMAIL.com ")).toBe(true);
    expect(isSuperAdminEmail("guldanekoc04@gmail.com")).toBe(true);
    expect(isSuperAdminEmail("  GulDaneKoc04@GMAIL.com ")).toBe(true);
    expect(isSuperAdminEmail("other@gmail.com")).toBe(false);
    expect(isSuperAdminEmail(null)).toBe(false);
  });

  it("assigns admin to all configured superadmin emails regardless of requested or stored role", () => {
    expect(
      resolveAccountRole({
        email: "CebrailKara@gmail.com",
        superAdminEmail,
        storedRole: null,
        requestedRole: "CREATOR",
      }),
    ).toBe("ADMIN");
    expect(
      resolveAccountRole({
        email: "  GulDaneKoc04@gmail.com ",
        superAdminEmail,
        storedRole: "CREATOR",
        requestedRole: "ADVERTISER",
      }),
    ).toBe("ADMIN");
  });

  it("keeps an existing advertiser account from switching roles", () => {
    expect(
      resolveAccountRole({
        email: "creator@example.com",
        superAdminEmail,
        storedRole: "ADVERTISER",
        requestedRole: "CREATOR",
      }),
    ).toBe("ADVERTISER");
  });

  it("does not accept an admin role stored for a non-superadmin", () => {
    expect(
      resolveAccountRole({
        email: "user@example.com",
        superAdminEmail,
        storedRole: "ADMIN",
        requestedRole: "CREATOR",
      }),
    ).toBe("CREATOR");
  });
});
