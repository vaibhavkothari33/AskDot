import { LIMITS } from "@/lib/limits";

export type FileKind = "pdf" | "txt";

export class FileValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FileValidationError";
  }
}

export interface ValidatedFile {
  kind: FileKind;
  mime: string;
  /** Sanitised display name (never used as a path). */
  displayName: string;
}

const CONTROL_CHARS = new RegExp("[\\u0000-\\u001F\\u007F]", "g");

/** Display-only name: strips paths and control characters, caps length. */
export function sanitizeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "file";
  return base.replace(CONTROL_CHARS, "").trim().slice(0, 200) || "file";
}

function extensionOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i < 0 ? "" : name.slice(i).toLowerCase();
}

/**
 * Validates an upload by extension, declared MIME type, size AND content
 * signature. The extension and MIME type are client-controlled, so the bytes
 * are the deciding check.
 */
export function validateUpload(args: {
  fileName: string;
  mimeType: string;
  size: number;
  head: Uint8Array;
}): ValidatedFile {
  const { fileName, mimeType, size, head } = args;
  if (size <= 0) throw new FileValidationError("That file is empty.");
  if (size > LIMITS.file.maxBytes) {
    throw new FileValidationError(
      `That file is too large. The limit is ${LIMITS.file.maxBytes / (1024 * 1024)} MB.`,
    );
  }

  const ext = extensionOf(fileName);
  const allowed = LIMITS.file.allowed.find((a) => a.ext === ext);
  if (!allowed) throw new FileValidationError("Only PDF and TXT files are supported.");

  const mime = mimeType.split(";")[0].trim().toLowerCase();
  // browsers sometimes send an empty or generic type; accept those, reject mismatches
  if (mime && mime !== "application/octet-stream" && mime !== allowed.mime) {
    throw new FileValidationError("The file type doesn't match its extension.");
  }

  if (allowed.kind === "pdf") {
    const sig = new TextDecoder("latin1").decode(head.slice(0, 1024));
    if (!sig.includes("%PDF-"))
      throw new FileValidationError("That file isn't a valid PDF.");
  } else {
    const sample = head.slice(0, 8192);
    if (sample.includes(0)) throw new FileValidationError("That file isn't plain text.");
    // PDFs, zips and images renamed to .txt
    const magic = new TextDecoder("latin1").decode(sample.slice(0, 8));
    if (
      magic.startsWith("%PDF-") ||
      magic.startsWith("PK") ||
      magic.startsWith("\x89PNG")
    ) {
      throw new FileValidationError("That file isn't plain text.");
    }
  }

  return {
    kind: allowed.kind,
    mime: allowed.mime,
    displayName: sanitizeFileName(fileName),
  };
}
