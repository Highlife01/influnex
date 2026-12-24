import { getInfluNexAdminStorageBucket } from "@/lib/firebase/admin";

export class ReceiptStorageError extends Error {
  constructor(cause?: unknown) {
    super(
      "[RECEIPT_STORAGE_FAILED] Dekont dosyasına şu anda ulaşılamıyor. Lütfen birkaç dakika sonra tekrar deneyin."
    );
    this.name = "ReceiptStorageError";
    this.cause = cause;
  }
}

export async function receiptFileExists(objectPath: string): Promise<boolean> {
  try {
    const [exists] = await getInfluNexAdminStorageBucket().file(objectPath).exists();
    return Boolean(exists);
  } catch (error) {
    throw new ReceiptStorageError(error);
  }
}

export async function assertReceiptFileExists(objectPath: string): Promise<void> {
  const exists = await receiptFileExists(objectPath);
  if (!exists) {
    throw new Error(
      "[RECEIPT_FILE_NOT_FOUND] Yüklenen dekont dosyası bulunamadı. Lütfen dekontu yeniden yükleyin."
    );
  }
}

export async function downloadReceiptFile(
  objectPath: string
): Promise<{ bytes: Buffer; contentType: string; fileName: string }> {
  const file = getInfluNexAdminStorageBucket().file(objectPath);
  try {
    const [exists] = await file.exists();
    if (!exists) {
      throw new Error("[RECEIPT_FILE_NOT_FOUND] Dekont dosyası bulunamadı.");
    }
    const [bytes] = await file.download();
    const [metadata] = await file.getMetadata();
    const contentType =
      typeof metadata?.contentType === "string" && metadata.contentType
        ? metadata.contentType
        : "application/octet-stream";
    const fileName = objectPath.split("/").pop() || "dekont";
    return { bytes: Buffer.from(bytes), contentType, fileName };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("[")) throw error;
    throw new ReceiptStorageError(error);
  }
}
