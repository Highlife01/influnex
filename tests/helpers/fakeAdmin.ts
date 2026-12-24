import { vi } from "vitest";

/**
 * In-memory stand-in for the Firebase Admin services used by API routes.
 * Transactions buffer their writes and apply them only when the callback
 * resolves, so a rejected transaction leaves the store untouched like the real one.
 */

type Doc = Record<string, unknown>;

const collections = new Map<string, Map<string, Doc>>();
const failingCollections = new Set<string>();

function col(name: string): Map<string, Doc> {
  let existing = collections.get(name);
  if (!existing) {
    existing = new Map();
    collections.set(name, existing);
  }
  return existing;
}

function snapshot(id: string, data: Doc | undefined) {
  return {
    id,
    exists: data !== undefined,
    data: () => (data ? structuredClone(data) : undefined),
    get: (field: string) => (data ? data[field] : undefined),
  };
}

function querySnapshot(docs: ReturnType<typeof snapshot>[]) {
  return { empty: docs.length === 0, size: docs.length, docs };
}

function assertWritable(name: string): void {
  if (failingCollections.has(name)) {
    throw new Error(`firestore unavailable: ${name}`);
  }
}

function assertNoUndefined(value: unknown, path = "data"): void {
  if (value === undefined) {
    throw new Error(`Cannot use "undefined" as a Firestore value (${path}).`);
  }
  if (value && typeof value === "object") {
    for (const [key, nested] of Object.entries(value as Doc)) {
      assertNoUndefined(nested, `${path}.${key}`);
    }
  }
}

function writeDoc(name: string, id: string, data: Doc, merge?: boolean): void {
  assertWritable(name);
  assertNoUndefined(data);
  const existing = merge ? col(name).get(id) ?? {} : {};
  col(name).set(id, structuredClone({ ...existing, ...data }));
}

interface FakeDocRef {
  collectionName: string;
  id: string;
  get: () => Promise<ReturnType<typeof snapshot>>;
  set: (data: Doc, opts?: { merge?: boolean }) => Promise<void>;
  delete: () => Promise<void>;
}

function docRef(collectionName: string, id: string): FakeDocRef {
  return {
    collectionName,
    id,
    get: async () => snapshot(id, col(collectionName).get(id)),
    set: async (data, opts) => writeDoc(collectionName, id, data, opts?.merge),
    delete: async () => {
      assertWritable(collectionName);
      col(collectionName).delete(id);
    },
  };
}

export const fakeFirestore = {
  collection: (name: string) => ({
    get: async () =>
      querySnapshot(
        Array.from(col(name).entries()).map(([id, data]) => snapshot(id, data))
      ),
    where: (field: string, _op: string, value: unknown) => ({
      get: async () =>
        querySnapshot(
          Array.from(col(name).entries())
            .filter(([, data]) => data[field] === value)
            .map(([id, data]) => snapshot(id, data))
        ),
    }),
    doc: (id: string) => docRef(name, id),
  }),
  runTransaction: async <T>(
    fn: (tx: {
      get: (ref: FakeDocRef) => Promise<ReturnType<typeof snapshot>>;
      set: (ref: FakeDocRef, data: Doc, opts?: { merge?: boolean }) => void;
    }) => Promise<T>
  ): Promise<T> => {
    const pending: Array<() => void> = [];
    const result = await fn({
      get: (ref) => ref.get(),
      set: (ref, data, opts) => {
        assertWritable(ref.collectionName);
        assertNoUndefined(data);
        pending.push(() =>
          writeDoc(ref.collectionName, ref.id, data, opts?.merge)
        );
      },
    });
    for (const apply of pending) apply();
    return result;
  },
};

export const fakeAuth = {
  verifyIdToken: vi.fn(),
  getUser: vi.fn(),
  setCustomUserClaims: vi.fn(),
  deleteUser: vi.fn(),
};

interface FakeStoredFile {
  bytes: Buffer;
  contentType: string;
}

const storedFiles = new Map<string, FakeStoredFile>();

export const fakeStorageBucket = {
  name: "influnex-test-bucket",
  file(objectPath: string) {
    return {
      save: async (
        buffer: Buffer,
        options?: { metadata?: { contentType?: string }; contentType?: string }
      ) => {
        storedFiles.set(objectPath, {
          bytes: Buffer.from(buffer),
          contentType:
            options?.contentType ||
            options?.metadata?.contentType ||
            "application/octet-stream",
        });
      },
      exists: async () => [storedFiles.has(objectPath)] as [boolean],
      download: async () => {
        const stored = storedFiles.get(objectPath);
        if (!stored) throw new Error("FILE_NOT_FOUND");
        return [stored.bytes] as [Buffer];
      },
      getMetadata: async () => {
        const stored = storedFiles.get(objectPath);
        if (!stored) throw new Error("FILE_NOT_FOUND");
        return [
          { contentType: stored.contentType, size: stored.bytes.length },
        ] as [{ contentType: string; size: number }];
      },
    };
  },
};

export function seedReceiptFile(
  objectPath: string,
  contentType = "application/pdf"
): void {
  storedFiles.set(objectPath, {
    bytes: Buffer.from("%PDF-1.4 test-receipt"),
    contentType,
  });
}

export function resetFakeAdmin(): void {
  collections.clear();
  failingCollections.clear();
  storedFiles.clear();
  for (const mock of Object.values(fakeAuth)) mock.mockReset();
}

export function seedDoc(collectionName: string, id: string, data: Doc): void {
  col(collectionName).set(id, structuredClone(data));
}

export function readDoc(collectionName: string, id: string): Doc | undefined {
  const data = col(collectionName).get(id);
  return data ? structuredClone(data) : undefined;
}

export function listDocs(collectionName: string): Doc[] {
  return Array.from(col(collectionName).values()).map((d) => structuredClone(d));
}

/** Makes every write to the collection fail, as when Firestore is unavailable. */
export function failWritesTo(collectionName: string): void {
  failingCollections.add(collectionName);
}

/** Signs the next request in as the given account. */
export function signInAs(
  uid: string,
  role: "ADVERTISER" | "CREATOR" | "ADMIN",
  extra: Record<string, unknown> = {}
): void {
  fakeAuth.verifyIdToken.mockResolvedValueOnce({
    uid,
    email: `${uid}@ornek.com`,
    email_verified: true,
    role,
    ...extra,
  });
}

export function jsonRequest(
  path: string,
  body?: unknown,
  headers: Record<string, string> = {}
): Request {
  return new Request(`https://www.influnex.com.tr${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      origin: "https://www.influnex.com.tr",
      authorization: "Bearer test-token",
      "content-type": "application/json",
      ...headers,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
