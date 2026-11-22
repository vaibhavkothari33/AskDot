import { describe, expect, it } from "vitest";
import { parsePdf, ParseError } from "@/server/ingestion/parsers/documents";
import { validateUpload } from "@/server/security/file-validation";

/** Builds a tiny valid single-page PDF. `text` null means a page with no text at all (like an image-only slide). */
function makePdf(text: string | null): Uint8Array {
  const content = text === null ? "" : `BT /F1 18 Tf 72 700 Td (${text}) Tj ET`;
  const objects = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "<</Type/Pages/Kids[3 0 R]/Count 1>>",
    "<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>",
    `<</Length ${content.length}>>\nstream\n${content}\nendstream`,
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) pdf += `${String(off).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<</Root 1 0 R/Size ${objects.length + 1}>>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

describe("parsePdf", () => {
  it("extracts text from a PDF that has a real text layer", async () => {
    const out = await parsePdf(makePdf("Opening hours are nine to five every weekday."));
    expect(out.pages).toBe(1);
    expect(out.text).toContain("Opening hours are nine to five every weekday.");
  });

  it("returns (almost) nothing for a page with no text layer, e.g. an image-only slide deck", async () => {
    const out = await parsePdf(makePdf(null));
    expect(out.text.trim().length).toBeLessThan(20);
  });

  it("reports damaged files clearly", async () => {
    await expect(
      parsePdf(new TextEncoder().encode("%PDF-1.4 this is not a pdf")),
    ).rejects.toThrow(ParseError);
  });

  it("passes upload validation as a real PDF", () => {
    const bytes = makePdf("hello");
    expect(
      validateUpload({
        fileName: "deck.pdf",
        mimeType: "application/pdf",
        size: bytes.length,
        head: bytes,
      }).kind,
    ).toBe("pdf");
  });
});

describe("noTextMessage", () => {
  it("gives actionable, type-specific guidance", async () => {
    const { noTextMessage } = await import("@/server/ingestion/pipeline");
    expect(noTextMessage({ type: "file", mime_type: "application/pdf" })).toMatch(
      /no selectable text.*written answers/,
    );
    expect(noTextMessage({ type: "website", mime_type: null })).toMatch(/JavaScript/);
    expect(noTextMessage({ type: "file", mime_type: "text/plain" })).toMatch(
      /text version/,
    );
    // the first import loads the HTML and PDF parsers, which can be slow on a busy machine
  }, 30_000);
});
