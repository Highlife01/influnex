"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CopyTextButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
}

/** Copies a share URL or handle to clipboard with brief visual feedback. */
export function CopyTextButton({
  text,
  label = "Linki Kopyala",
  copiedLabel = "Kopyalandı",
  className = "",
}: CopyTextButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "true");
      textarea.style.position = "absolute";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-2xs transition hover:bg-slate-100 ${className}`}
    >
      {copied ? (
        <Check size={14} className="text-emerald-600" aria-hidden="true" />
      ) : (
        <Copy size={14} className="text-slate-600" aria-hidden="true" />
      )}
      {copied ? copiedLabel : label}
    </button>
  );
}
