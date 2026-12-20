import { MessageCircle } from "lucide-react";
import { SITE_CONTACT } from "@/lib/config/contact";

export function WhatsAppButton() {
  return (
    <a
      href={SITE_CONTACT.whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`WhatsApp’tan InfluNex’e ulaşın: ${SITE_CONTACT.phoneDigits}`}
      className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 inline-flex min-h-12 items-center gap-2.5 rounded-full bg-[#128c4a] px-4 text-sm font-bold text-white shadow-lg shadow-emerald-950/20 transition-[background-color,transform,box-shadow] hover:-translate-y-0.5 hover:bg-[#0f773f] hover:shadow-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f773f] lg:bottom-6 print:hidden"
    >
      <MessageCircle size={20} aria-hidden="true" />
      <span>WhatsApp’tan yazın</span>
      <span className="border-l border-white/40 pl-2 text-[11px] font-medium sm:text-xs">
        {SITE_CONTACT.phoneDisplay}
      </span>
    </a>
  );
}
