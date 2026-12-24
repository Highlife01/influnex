export const AUTH_SESSION_HINT_KEY = "influnex_auth_hint";

/**
 * Records a lightweight browser hint indicating a Firebase Auth session exists
 * so public pages can skip loading Firebase Auth JS for anonymous visitors.
 */
export function markAuthSessionHint(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUTH_SESSION_HINT_KEY, "1");
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function clearAuthSessionHint(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(AUTH_SESSION_HINT_KEY);
  } catch {
    // Ignore storage restrictions.
  }
}

/**
 * Non-invasively checks if the current browser appears to have a Firebase Auth
 * session without importing Firebase SDKs or initializing IndexedDB stores.
 */
export async function hasLikelyFirebaseSession(): Promise<boolean> {
  if (typeof window === "undefined") return false;

  try {
    if (window.localStorage.getItem(AUTH_SESSION_HINT_KEY) === "1") {
      return true;
    }
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith("firebase:authUser:")) {
        return true;
      }
    }
  } catch {
    // Continue to IndexedDB check.
  }

  if (typeof indexedDB === "undefined") {
    return false;
  }

  try {
    if (typeof indexedDB.databases === "function") {
      const dbs = await indexedDB.databases();
      if (!dbs.some((db) => db.name === "firebaseLocalStorageDb")) {
        return false;
      }
    }

    return await new Promise<boolean>((resolve) => {
      let abortedNewDb = false;
      const openReq = indexedDB.open("firebaseLocalStorageDb");

      openReq.onupgradeneeded = () => {
        // Abort so first-time anonymous visitors never trigger DB creation.
        abortedNewDb = true;
        openReq.transaction?.abort();
        resolve(false);
      };

      openReq.onsuccess = () => {
        const db = openReq.result;
        if (
          abortedNewDb ||
          !db.objectStoreNames.contains("firebaseLocalStorage")
        ) {
          db.close();
          resolve(false);
          return;
        }
        try {
          const tx = db.transaction("firebaseLocalStorage", "readonly");
          const countReq = tx.objectStore("firebaseLocalStorage").count();
          countReq.onsuccess = () => {
            const hasRecords = countReq.result > 0;
            db.close();
            resolve(hasRecords);
          };
          countReq.onerror = () => {
            db.close();
            resolve(false);
          };
        } catch {
          db.close();
          resolve(false);
        }
      };

      openReq.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}
