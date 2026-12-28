import fs from "fs";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import { env } from ".";
import { BadRequestError } from "../utils/errors";

export const MAX_RECEIPT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export type AllowedReceiptMime =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "application/pdf";

const ALLOWED_EXT_TO_MIME: Record<string, AllowedReceiptMime> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

const MIME_TO_CANONICAL_EXT: Record<AllowedReceiptMime, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
};

/**
 * Resolve the private deposit receipt upload root directory safely.
 * Kept strictly outside any static/public directory on the VPS.
 */
export function getReceiptUploadDir(): string {
  const configured = env.UPLOAD_DIR.trim() || "uploads/deposit-receipts";
  const resolved = path.isAbsolute(configured)
    ? path.resolve(configured)
    : path.resolve(process.cwd(), configured);
  fs.mkdirSync(resolved, { recursive: true, mode: 0o750 });
  return resolved;
}

/**
 * Resolve a stored filename inside UPLOAD_DIR with path-traversal protection.
 */
export function resolveStoredReceiptPath(fileName: string): string {
  const baseDir = getReceiptUploadDir();
  const safeBase = path.basename(fileName);
  if (!safeBase || safeBase !== fileName || safeBase.includes("..")) {
    throw new BadRequestError("Invalid receipt filename");
  }
  const resolved = path.resolve(baseDir, safeBase);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new BadRequestError("Invalid receipt path");
  }
  return resolved;
}

/**
 * Detect actual file type from magic bytes (never trust MIME header or extension alone).
 */
export function detectMagicMimeType(buffer: Buffer): AllowedReceiptMime | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  // PDF: %PDF-
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return "application/pdf";
  }

  return null;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    try {
      cb(null, getReceiptUploadDir());
    } catch (err) {
      cb(err as Error, "");
    }
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mappedMime = ALLOWED_EXT_TO_MIME[ext];
    const safeExt = mappedMime ? MIME_TO_CANONICAL_EXT[mappedMime] : ".bin";
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

export const uploadDepositReceipt = multer({
  storage,
  limits: {
    fileSize: MAX_RECEIPT_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const expectedMime = ALLOWED_EXT_TO_MIME[ext];
    if (!expectedMime) {
      cb(
        new BadRequestError(
          "Unsupported file type. Only JPG, PNG, WebP, or PDF receipts are allowed."
        )
      );
      return;
    }

    const declaredMime = file.mimetype.toLowerCase();
    if (
      declaredMime !== expectedMime &&
      !(expectedMime === "image/jpeg" && declaredMime === "image/jpg")
    ) {
      cb(
        new BadRequestError(
          "File extension does not match declared file content type."
        )
      );
      return;
    }

    cb(null, true);
  },
});

/**
 * Inspect the uploaded file's magic bytes on disk; remove immediately if invalid.
 * Returns the verified canonical MIME type.
 */
export async function verifyAndLockReceiptFile(
  file: Express.Multer.File
): Promise<AllowedReceiptMime> {
  const filePath = resolveStoredReceiptPath(file.filename);

  let handle: fs.promises.FileHandle | null = null;
  try {
    handle = await fs.promises.open(filePath, "r");
    const header = Buffer.alloc(16);
    const { bytesRead } = await handle.read(header, 0, 16, 0);
    await handle.close();
    handle = null;

    const detected = detectMagicMimeType(header.subarray(0, bytesRead));
    const ext = path.extname(file.originalname).toLowerCase();
    const expected = ALLOWED_EXT_TO_MIME[ext];

    if (!detected || !expected || detected !== expected) {
      await safeRemoveReceiptFile(file.filename);
      throw new BadRequestError(
        "Invalid receipt file signature. Please upload a genuine JPG, PNG, WebP, or PDF file."
      );
    }

    await fs.promises.chmod(filePath, 0o640).catch(() => undefined);
    return detected;
  } catch (err) {
    if (handle) {
      await handle.close().catch(() => undefined);
    }
    await safeRemoveReceiptFile(file.filename);
    throw err;
  }
}

export async function safeRemoveReceiptFile(fileName: string): Promise<void> {
  try {
    const filePath = resolveStoredReceiptPath(fileName);
    await fs.promises.unlink(filePath);
  } catch {
    // Ignore missing files during cleanup
  }
}
