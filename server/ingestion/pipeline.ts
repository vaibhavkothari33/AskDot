import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { LIMITS } from "@/lib/limits";
import type { KnowledgeSourceForJob } from "@/types/knowledge";
import { assertCrawlAllowed } from "@/server/ingestion/crawler/robots";
import { assertOk, CrawlError, safeFetch } from "@/server/ingestion/crawler/safe-fetch";
import { dedupeParagraphs, normalizeText } from "@/server/ingestion/normalize";
import { parsePdf, parseTxt } from "@/server/ingestion/parsers/documents";
import { extractHtml } from "@/server/ingestion/parsers/html";
import { validateUpload } from "@/server/security/file-validation";

/** Failure with a customer-safe message. */
export class IngestionError extends Error {
  constructor(
    message: string,
    readonly retryable = false,
  ) {
    super(message);
    this.name = "IngestionError";
  }
}

export interface ExtractedSource {
  text: string;
  /** Better title discovered while reading (e.g. page title). */
  title: string | null;
  /** URL to attach to every chunk, so answers can link back. */
  url: string | null;
  pages: number;
  truncated: boolean;
}

/** Normalises, de-duplicates and size-limits extracted text. */
export function prepareText(raw: string): { text: string; truncated: boolean } {
  let text = dedupeParagraphs(normalizeText(raw));
  let truncated = false;
  if (text.length > LIMITS.maxExtractedChars) {
    text = text.slice(0, LIMITS.maxExtractedChars);
    truncated = true;
  }
  return { text, truncated };
}

async function extractWebsite(source: KnowledgeSourceForJob): Promise<ExtractedSource> {
  if (!source.url) throw new IngestionError("This source has no address.");
  await assertCrawlAllowed(source.url);

  const page = await safeFetch(source.url);
  assertOk(page);

  const xRobots = String(page.headers["x-robots-tag"] ?? "").toLowerCase();
  if (/\bnoindex\b|\bnone\b/.test(xRobots)) {
    throw new IngestionError(
      "This page asks not to be indexed (noindex), so we skipped it.",
    );
  }

  if (page.contentType.startsWith("text/plain")) {
    const { text, truncated } = prepareText(page.body);
    return { text, title: null, url: page.url, pages: 1, truncated };
  }

  const extracted = extractHtml(page.body, page.url);
  if (extracted.noindex) {
    throw new IngestionError(
      "This page asks not to be indexed (noindex), so we skipped it.",
    );
  }
  const { text, truncated } = prepareText(extracted.text);
  return {
    text,
    title: extracted.title || null,
    url: extracted.canonicalUrl ?? page.url,
    pages: 1,
    truncated,
  };
}

async function extractFile(
  admin: SupabaseClient,
  source: KnowledgeSourceForJob,
): Promise<ExtractedSource> {
  if (!source.storage_path) throw new IngestionError("This file is missing.");
  const { data, error } = await admin.storage
    .from("knowledge-files")
    .download(source.storage_path);
  if (error || !data) {
    throw new IngestionError(
      "We couldn't read the uploaded file. Please upload it again.",
    );
  }
  const bytes = new Uint8Array(await data.arrayBuffer());

  // re-validate from the stored bytes; never trust that the upload path did its job
  const validated = validateUpload({
    fileName: source.file_name ?? "file",
    mimeType: source.mime_type ?? "",
    size: bytes.length,
    head: bytes.slice(0, 8192),
  });

  const parsed = validated.kind === "pdf" ? await parsePdf(bytes) : parseTxt(bytes);
  const { text, truncated } = prepareText(parsed.text);
  return { text, title: null, url: null, pages: parsed.pages, truncated };
}

function extractFaq(source: KnowledgeSourceForJob): ExtractedSource {
  const { text, truncated } = prepareText(
    `Question: ${source.title}\n\nAnswer: ${source.raw_text ?? ""}`,
  );
  return { text, title: null, url: null, pages: 1, truncated };
}

export async function extractSource(
  admin: SupabaseClient,
  source: KnowledgeSourceForJob,
): Promise<ExtractedSource> {
  let result: ExtractedSource;
  if (source.type === "website") result = await extractWebsite(source);
  else if (source.type === "file") result = await extractFile(admin, source);
  else result = extractFaq(source);

  if (result.text.length < 20) throw new IngestionError(noTextMessage(source));
  return result;
}

/** Explains why nothing was readable and what the customer can do about it. */
export function noTextMessage(
  source: Pick<KnowledgeSourceForJob, "type" | "mime_type">,
): string {
  if (source.type === "website") {
    return "We couldn't find readable text on this page. It may load its content with JavaScript. Try a different page, or add the details as written answers.";
  }
  if (source.type === "file" && source.mime_type === "application/pdf") {
    return "This PDF has no selectable text. It may be scanned, or slides exported with text as images or outlines. Export it again with selectable text (for example from Google Slides or PowerPoint), or add the key points as written answers.";
  }
  return "We couldn't find readable text in this file. Upload a text version, or add the details as written answers.";
}

export { CrawlError };
