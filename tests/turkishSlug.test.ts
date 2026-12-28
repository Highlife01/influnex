import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fakeAuth,
  fakeFirestore,
  jsonRequest,
  readDoc,
  resetFakeAdmin,
  signInAs,
} from "./helpers/fakeAdmin";

vi.mock("@/lib/firebase/admin", () => ({
  FirebaseAdminConfigurationError: class FirebaseAdminConfigurationError extends Error {},
  getInfluNexAdminServices: () => ({
    auth: fakeAuth,
    firestore: fakeFirestore,
  }),
}));

vi.mock("@/lib/email/welcomeEmail", () => ({
  sendWelcomeEmailViaSmtp: vi.fn().mockResolvedValue({ sent: false }),
}));

import { POST as syncAuthProfile } from "@/app/api/auth/profile/route";
import {
  sanitizeLiveUsernameInput,
  slugifyTurkishUsername,
  transliterateTurkishToAscii,
} from "@/lib/text/turkishSlug";

describe("Turkish Username & Slug Normalization", () => {
  beforeEach(() => {
    resetFakeAdmin();
  });

  it("handles uppercase dotted İ and Turkish diacritics without splitting into i-", () => {
    expect(slugifyTurkishUsername("İlke Çevik")).toBe("ilke-cevik");
    expect(slugifyTurkishUsername("İpek Görmüş")).toBe("ipek-gormus");
    expect(slugifyTurkishUsername("Irmak Işık")).toBe("irmak-isik");
    expect(slugifyTurkishUsername("Şeyda Üşenmez Çağlar")).toBe(
      "seyda-usenmez-caglar"
    );
    expect(slugifyTurkishUsername("  @Özge_Şahin  ")).toBe("ozge-sahin");
    expect(slugifyTurkishUsername("I\u0307lke Çevik")).toBe("ilke-cevik");
    expect(transliterateTurkishToAscii("İĞÜŞÖÇığüşöç")).toBe("IGUSOCigusoc".toLowerCase());
    expect(sanitizeLiveUsernameInput("@İlkeÇevik-123")).toBe("ilkecevik-123");
  });

  it("creates clean creator starter username on /api/auth/profile for Turkish İ names", async () => {
    fakeAuth.getUser.mockResolvedValue({
      uid: "ilke_uid_1",
      email: "ilke@ornek.com",
      customClaims: {},
    });
    signInAs("ilke_uid_1", "CREATOR", { name: "İlke Çevik" });

    const res = await syncAuthProfile(
      jsonRequest("/api/auth/profile", {
        role: "CREATOR",
        displayName: "İlke Çevik",
      })
    );
    expect(res.status).toBe(200);

    const publicProfile = readDoc("influnex_publicCreatorProfiles", "ilke_uid_1");
    expect(publicProfile?.username).toBe("ilke-cevik");
  });
});
