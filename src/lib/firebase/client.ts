import {
  getFirestore,
  initializeFirestore,
  type Firestore,
} from "firebase/firestore";
import { getInfluNexFirebaseApp } from "./authClient";
import { INFLUNEX_FIRESTORE_DATABASE_ID } from "./isolation";

export {
  getInfluNexAuth,
  getInfluNexFirebaseApp,
  getInfluNexGoogleProvider,
} from "./authClient";

/**
 * Connects strictly to the isolated `influnex-db` Firestore instance.
 * Never falls back to `(default)` database to guarantee data isolation on `karacateknik-b202f`.
 */
export function getInfluNexFirestore(): Firestore {
  const app = getInfluNexFirebaseApp();
  try {
    return initializeFirestore(
      app,
      { ignoreUndefinedProperties: true },
      INFLUNEX_FIRESTORE_DATABASE_ID
    );
  } catch {
    return getFirestore(app, INFLUNEX_FIRESTORE_DATABASE_ID);
  }
}
