import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isPrivateIpAddress,
  MAIL_SYNC_INTERVAL_MINUTES,
  MAIL_SYNC_INTERVAL_MS,
} from "@/lib/email/mailboxConfig";
import { verifyMailSyncRequest } from "@/lib/email/mailAuth";
import {
  BUILT_IN_MAIL_TEMPLATES,
  DEFAULT_SIGNATURE_HTML,
} from "@/lib/email/mailTemplates";
import {
  hasRemoteImagesInHtml,
  htmlToPlainPreview,
  parseAuthResultsHeader,
  sanitizeMailHtml,
  textToMailHtml,
} from "@/lib/email/sanitizeMail";

vi.mock("@/lib/security/apiGuard", () => ({
  verifyApiTokenRequest: vi.fn(async () => ({
    allowed: false,
    status: 401,
    error: "AUTHENTICATION_REQUIRED",
  })),
}));

afterEach(() => {
  delete process.env.MAIL_SYNC_SECRET;
});

describe("SafirMail-style InfluNex mailbox helpers", () => {
  it("sanitizes dangerous HTML and detects remote tracking images", () => {
    const dirty =
      '<div><script>alert(1)</script><p onclick="evil()">Merhaba</p><a href="javascript:alert(2)">Bad</a><a href="https://www.influnex.com.tr">Good</a><img src="https://tracker.example/p.gif" width="1" height="1" /></div>';
    const clean = sanitizeMailHtml(dirty);
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("javascript:");
    expect(clean).toContain('href="https://www.influnex.com.tr"');
    expect(clean).toContain('rel="noreferrer noopener"');
    expect(hasRemoteImagesInHtml(clean)).toBe(true);
    expect(hasRemoteImagesInHtml('<img src="data:image/png;base64,AAAA" />')).toBe(false);
    expect(htmlToPlainPreview(clean)).toContain("Merhaba");
    expect(textToMailHtml("<b>hi</b>")).toContain("&lt;b&gt;hi&lt;/b&gt;");
  });

  it("parses SPF, DKIM, and DMARC from Authentication-Results headers", () => {
    const parsed = parseAuthResultsHeader(
      "Authentication-Results: mx.example; spf=pass; dkim=pass; dmarc=fail"
    );
    expect(parsed).toEqual({ spf: "pass", dkim: "pass", dmarc: "fail" });
    expect(parseAuthResultsHeader("")).toBeUndefined();
  });

  it("blocks private, loopback, metadata, and IPv4-mapped IPv6 addresses (SSRF guard)", () => {
    expect(isPrivateIpAddress("127.0.0.1")).toBe(true);
    expect(isPrivateIpAddress("10.0.0.5")).toBe(true);
    expect(isPrivateIpAddress("169.254.169.254")).toBe(true);
    expect(isPrivateIpAddress("192.168.1.10")).toBe(true);
    expect(isPrivateIpAddress("::1")).toBe(true);
    expect(isPrivateIpAddress("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateIpAddress("8.8.8.8")).toBe(false);
    expect(isPrivateIpAddress("94.73.146.50")).toBe(false);
  });

  it("configures 2-hour sync interval and validates Cloud Scheduler bearer secret", async () => {
    expect(MAIL_SYNC_INTERVAL_MINUTES).toBe(120);
    expect(MAIL_SYNC_INTERVAL_MS).toBe(7_200_000);

    process.env.MAIL_SYNC_SECRET = "s3cr3t-test-token-for-scheduler";
    const okReq = new Request("https://www.influnex.com.tr/api/v1/admin/mail/sync", {
      method: "POST",
      headers: { Authorization: "Bearer s3cr3t-test-token-for-scheduler" },
    });
    const okRes = await verifyMailSyncRequest(okReq);
    expect(okRes).toEqual({
      allowed: true,
      actorUid: "system:mail-sync-scheduler",
      actorRole: "SCHEDULER",
    });

    const badReq = new Request("https://www.influnex.com.tr/api/v1/admin/mail/sync", {
      method: "POST",
      headers: { Authorization: "Bearer wrong-token" },
    });
    const badRes = await verifyMailSyncRequest(badReq);
    expect(badRes.allowed).toBe(false);
  });

  it("ships clean built-in Turkish templates and corporate signature for info@influnex.com.tr", () => {
    expect(DEFAULT_SIGNATURE_HTML).toContain("info@influnex.com.tr");
    expect(DEFAULT_SIGNATURE_HTML).not.toMatch(/pass(word)?\s*[:=]/i);
    expect(BUILT_IN_MAIL_TEMPLATES.length).toBeGreaterThanOrEqual(5);
    for (const tpl of BUILT_IN_MAIL_TEMPLATES) {
      expect(tpl.htmlBody).not.toMatch(/pass(word)?\s*[:=]/i);
      expect(tpl.name.length).toBeGreaterThan(3);
    }
  });
});
