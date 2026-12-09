"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";

interface InlineDeleteConfirmButtonProps {
  targetLabel: string;
  idleTitle: string;
  idleClassName?: string;
  onConfirmDelete: () => void | Promise<void>;
}

/**
 * Requires an explicit two-step inline confirmation before running destructive
 * admin actions, preventing accidental row-shift or double-click deletions.
 */
export function InlineDeleteConfirmButton({
  targetLabel,
  idleTitle,
  idleClassName = "rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50",
  onConfirmDelete,
}: InlineDeleteConfirmButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleConfirm() {
    if (deleting) return;
    setDeleting(true);
    try {
      await onConfirmDelete();
    } finally {
      setDeleting(false);
      setConfirming(false);
    }
  }

  if (confirming) {
    return (
      <div className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-1.5 py-1">
        <button
          type="button"
          disabled={deleting}
          onClick={() => {
            void handleConfirm();
          }}
          title={`${targetLabel} kaydını kalıcı olarak sil`}
          aria-label={`${targetLabel} silmeyi onayla`}
          className="rounded bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-red-700 disabled:opacity-50"
        >
          {deleting ? "Siliniyor..." : "Silmeyi Onayla"}
        </button>
        <button
          type="button"
          disabled={deleting}
          onClick={() => setConfirming(false)}
          className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          Vazgeç
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className={idleClassName}
      title={idleTitle}
      aria-label={`${targetLabel} — ${idleTitle}`}
    >
      <Trash2 size={13} />
    </button>
  );
}
