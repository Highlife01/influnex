import { afterEach, describe, expect, it, vi } from "vitest";
import {
  attemptOneShotReload,
  clearReloadGuard,
  isRecoverableChunkError,
} from "@/lib/client/errorRecovery";

describe("errorRecovery", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("detects Next.js and Safari chunk/module deploy-skew errors", () => {
    const chunkErr = new Error("Loading chunk 421 failed.");
    chunkErr.name = "ChunkLoadError";
    expect(isRecoverableChunkError(chunkErr)).toBe(true);
    expect(
      isRecoverableChunkError("Importing a module script failed.")
    ).toBe(true);
    expect(
      isRecoverableChunkError(
        new Error("Failed to fetch dynamically imported module: /_next/static/chunks/app.js")
      )
    ).toBe(true);
    expect(
      isRecoverableChunkError(
        new Error('Server Action "abc123" was not found on the server.')
      )
    ).toBe(true);
    expect(isRecoverableChunkError(new TypeError("Cannot read properties of null"))).toBe(
      false
    );
    expect(isRecoverableChunkError(null)).toBe(false);
  });

  it("reloads once within cooldown and resets after clearReloadGuard", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-19T20:00:00Z"));
    const store = new Map<string, string>();
    const reload = vi.fn();

    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
        removeItem: (k: string) => {
          store.delete(k);
        },
      },
      location: { reload },
    });

    expect(attemptOneShotReload()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);

    // Within 30s cooldown: must not reload again (prevents infinite loop).
    vi.advanceTimersByTime(10_000);
    expect(attemptOneShotReload()).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);

    // After healthy mount clears the guard: reloads cleanly again.
    clearReloadGuard();
    expect(attemptOneShotReload()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);

    // After cooldown expires: reloads cleanly again.
    vi.advanceTimersByTime(31_000);
    expect(attemptOneShotReload()).toBe(true);
    expect(reload).toHaveBeenCalledTimes(3);
  });

  it("fails safely when sessionStorage throws in restricted mode", () => {
    const reload = vi.fn();
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: () => {
          throw new Error("SecurityError");
        },
        setItem: () => {
          throw new Error("QuotaExceededError");
        },
        removeItem: () => {
          throw new Error("SecurityError");
        },
      },
      location: { reload },
    });

    expect(attemptOneShotReload()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(() => clearReloadGuard()).not.toThrow();
  });
});
