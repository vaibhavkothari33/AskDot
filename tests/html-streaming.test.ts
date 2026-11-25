import { describe, expect, it } from "vitest";
import { extractHtml } from "@/server/ingestion/parsers/html";

const page = (body: string) => `<!doctype html><html><body>${body}</body></html>`;
const text = (body: string) => extractHtml(page(body), "https://example.com/").text;

describe("streamed React pages", () => {
  it("reads content sent after the loading placeholder", () => {
    const out = text(
      '<main><template id="B:0"></template><p>Loading...</p></main>' +
        '<div hidden id="S:0"><h1>Founding Engineer at Aistad</h1></div>',
    );
    expect(out).toContain("Founding Engineer at Aistad");
  });

  it("reads nested segments, including a placeholder inside another segment", () => {
    const out = text(
      '<template id="B:0"></template>' +
        '<div hidden id="S:0"><p>Outer</p><template id="P:1"></template></div>' +
        '<div hidden id="S:1"><p>Inner detail</p></div>',
    );
    expect(out).toContain("Outer");
    expect(out).toContain("Inner detail");
  });

  it("keeps every card, not only the first article", () => {
    const card = (name: string) =>
      `<article><h2>${name}</h2><p>${"detail ".repeat(40)}</p></article>`;
    const out = text(card("First project") + card("Second project"));
    expect(out).toContain("First project");
    expect(out).toContain("Second project");
  });

  it("keeps expandable section titles but not ordinary buttons", () => {
    const out = text(
      '<button aria-expanded="false" aria-controls="a">Aistad, Founding Engineer</button>' +
        "<button>Add to cart</button><p>Details</p>",
    );
    expect(out).toContain("Aistad, Founding Engineer");
    expect(out).not.toContain("Add to cart");
  });

  it("still ignores ordinary hidden content", () => {
    const out = text(
      '<p>Visible</p><div hidden>Secret note</div><div hidden id="menu">Menu text</div>',
    );
    expect(out).toContain("Visible");
    expect(out).not.toContain("Secret note");
    expect(out).not.toContain("Menu text");
  });
});
