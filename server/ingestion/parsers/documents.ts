import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import { LIMITS } from "@/lib/limits";

export class ParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ParseError";
  }
}

/** Extracts text from a PDF. Treated as untrusted input; nothing in it is executed. */
export async function parsePdf(
  data: Uint8Array,
): Promise<{ text: string; pages: number }> {
  let pdf;
  try {
    pdf = await getDocumentProxy(data);
  } catch {
    throw new ParseError(
      "We couldn't open that PDF. It may be damaged or password-protected.",
    );
  }
  if (pdf.numPages > LIMITS.maxPdfPages) {
    throw new ParseError(
      `That PDF has more than ${LIMITS.maxPdfPages} pages. Split it and upload the parts.`,
    );
  }
  try {
    const { text, totalPages } = await extractText(pdf, { mergePages: true });
    return { text, pages: totalPages };
  } catch {
    throw new ParseError("We couldn't read the text in that PDF.");
  }
}

export function parseTxt(data: Uint8Array): { text: string; pages: number } {
  return { text: new TextDecoder("utf-8").decode(data), pages: 1 };
}
