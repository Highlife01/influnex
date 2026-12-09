import { SITE_CONTACT } from "@/lib/config/contact";
import { validateTurkishIban } from "@/lib/finance/iban";

export interface CompanyBankTransferInfo {
  liveEnabled: boolean;
  configured: boolean;
  legalTitle: string;
  bankName: string;
  iban: string;
  formattedIban: string;
  supportPhone: string;
  supportWhatsappUrl: string;
  supportEmail: string;
  reasonTr?: string;
}

/**
 * Reads company bank transfer instructions strictly from server environment
 * variables. Never returns a placeholder or made-up IBAN when unconfigured.
 */
export function getCompanyBankTransferInfo(
  env: Record<string, string | undefined> = process.env
): CompanyBankTransferInfo {
  const liveFlag = String(env.BANK_TRANSFER_LIVE_ENABLED || "")
    .trim()
    .toLowerCase();
  const liveEnabled = liveFlag === "true";
  const legalTitle = String(env.COMPANY_LEGAL_TITLE || "").trim();
  const bankName = String(env.COMPANY_BANK_NAME || "").trim();
  const rawIban = String(env.COMPANY_BANK_IBAN || "").trim();
  const ibanCheck = rawIban ? validateTurkishIban(rawIban) : null;

  if (!liveEnabled || !legalTitle || !bankName || !ibanCheck?.ok) {
    return {
      liveEnabled,
      configured: false,
      legalTitle: "",
      bankName: "",
      iban: "",
      formattedIban: "",
      supportPhone: SITE_CONTACT.phoneDisplay,
      supportWhatsappUrl: SITE_CONTACT.whatsappUrl,
      supportEmail: SITE_CONTACT.email,
      reasonTr: !liveEnabled
        ? "Şirket banka havalesi bilgileri henüz canlıya açılmadı. Hızlı ödeme veya kurumsal fatura/IBAN desteği için destek hattımıza ulaşabilirsiniz."
        : "Şirket IBAN / unvan bilgisi eksik veya geçersiz. Lütfen yöneticiye bildirin.",
    };
  }

  return {
    liveEnabled: true,
    configured: true,
    legalTitle,
    bankName,
    iban: ibanCheck.iban,
    formattedIban: ibanCheck.formatted,
    supportPhone: SITE_CONTACT.phoneDisplay,
    supportWhatsappUrl: SITE_CONTACT.whatsappUrl,
    supportEmail: SITE_CONTACT.email,
  };
}
