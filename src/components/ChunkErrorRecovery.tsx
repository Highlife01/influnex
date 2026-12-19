"use client";

import { useEffect } from "react";
import {
  attemptOneShotReload,
  clearReloadGuard,
  isRecoverableChunkError,
} from "@/lib/client/errorRecovery";

export function ChunkErrorRecovery() {
  useEffect(() => {
    clearReloadGuard();

    function handleError(event: ErrorEvent) {
      if (isRecoverableChunkError(event.error ?? event.message)) {
        attemptOneShotReload();
      }
    }

    function handleRejection(event: PromiseRejectionEvent) {
      if (isRecoverableChunkError(event.reason)) {
        attemptOneShotReload();
      }
    }

    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
    };
  }, []);

  return null;
}
