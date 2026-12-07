import { NextResponse } from "next/server";
import { z } from "zod";
import {
  FirebaseAdminConfigurationError,
  getInfluNexAdminServices,
} from "@/lib/firebase/admin";
import { resolveAccountRole } from "@/lib/auth/roles";
import { sendWelcomeEmailViaSmtp } from "@/lib/email/welcomeEmail";

export const runtime = "nodejs";

const profileSchema = z.object({
  role: z.enum(["ADVERTISER", "CREATOR"]),
});

const SUPERADMIN_EMAIL = (
  process.env.SUPERADMIN_EMAIL || "cebrailkara@gmail.com"
).trim().toLowerCase();

function dashboardPath(locale: string, role: string): string {
  if (role === "ADMIN") return `/${locale}/yonetim`;
  if (role === "CREATOR") return `/${locale}/yayinci/panel`;
  return `/${locale}/reklamveren/panel`;
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  const parsedBody = profileSchema.safeParse(await request.json().catch(() => null));

  if (!idToken || !parsedBody.success) {
    return NextResponse.json(
      { error: "Geçerli Google oturumu ve hesap türü gerekli." },
      { status: 400 },
    );
  }

  let services: ReturnType<typeof getInfluNexAdminServices>;
  try {
    services = getInfluNexAdminServices();
  } catch (error) {
    if (error instanceof FirebaseAdminConfigurationError) {
      return NextResponse.json(
        {
          error:
            "Google girişi için sunucu Firebase Admin kimlik bilgileri yapılandırılmamış.",
        },
        { status: 503 },
      );
    }
    console.error("[AUTH_ADMIN_INIT_FAILED]", error);
    return NextResponse.json(
      { error: "Kimlik doğrulama servisi şu anda kullanılamıyor." },
      { status: 500 },
    );
  }

  let decodedToken;
  try {
    decodedToken = await services.auth.verifyIdToken(idToken, true);
  } catch {
    return NextResponse.json(
      { error: "Google oturumunuz doğrulanamadı. Lütfen yeniden giriş yapın." },
      { status: 401 },
    );
  }

  const email = decodedToken.email?.trim().toLowerCase();
  if (!email || decodedToken.email_verified !== true) {
    return NextResponse.json(
      { error: "Doğrulanmış bir Google e-posta adresiyle giriş yapın." },
      { status: 403 },
    );
  }

  try {
    const userRef = services.firestore
      .collection("influnex_users")
      .doc(decodedToken.uid);
    const userSnapshot = await userRef.get();
    const storedRole = userSnapshot.get("role");
    const role = resolveAccountRole({
      email,
      superAdminEmail: SUPERADMIN_EMAIL,
      storedRole,
      requestedRole: parsedBody.data.role,
    });
    const isSuperAdmin = role === "ADMIN";
    const now = new Date().toISOString();
    const existingUser = await services.auth.getUser(decodedToken.uid);

    await services.auth.setCustomUserClaims(decodedToken.uid, {
      ...existingUser.customClaims,
      role,
      admin: isSuperAdmin,
    });

    const isNewUser = !userSnapshot.exists;
    const alreadyWelcomed = Boolean(userSnapshot.get("welcomeEmailSentAt"));

    await userRef.set(
      {
        uid: decodedToken.uid,
        tenantId: "influnex",
        role,
        email,
        displayName: decodedToken.name || "",
        photoURL: decodedToken.picture || "",
        ...(isNewUser ? { createdAt: now } : {}),
        ...(isNewUser && !isSuperAdmin && !alreadyWelcomed
          ? { welcomeEmailSentAt: now }
          : {}),
        updatedAt: now,
      },
      { merge: true },
    );

    const locale =
      request.headers.get("x-influnex-locale") === "en" ? "en" : "tr";

    if (isNewUser && !isSuperAdmin && !alreadyWelcomed) {
      try {
        const welcomeRes = await sendWelcomeEmailViaSmtp({
          toEmail: email,
          displayName: decodedToken.name || "",
          role: role === "CREATOR" ? "CREATOR" : "ADVERTISER",
          locale,
        });
        if (welcomeRes.sent && welcomeRes.messageId) {
          await userRef.set(
            { welcomeEmailMessageId: welcomeRes.messageId },
            { merge: true },
          );
        } else if (welcomeRes.skippedReason === "SMTP_NOT_CONFIGURED") {
          await userRef.set({ welcomeEmailSentAt: null }, { merge: true });
        }
      } catch (mailError) {
        console.error("[GOOGLE_SIGNUP_WELCOME_MAIL_FAILED]", mailError);
      }
    }

    return NextResponse.json({
      role,
      dashboardPath: dashboardPath(locale, role),
    });
  } catch (error) {
    console.error("[AUTH_PROFILE_SYNC_FAILED]", error);
    return NextResponse.json(
      { error: "Hesap rolünüz kaydedilemedi. Lütfen tekrar deneyin." },
      { status: 500 },
    );
  }
}
