import { describe, expect, it } from "vitest";
import { parseUrls } from "@/lib/parse-urls";

describe("parseUrls", () => {
  it("reads a bulleted list pasted into one line", () => {
    expect(
      parseUrls("- https://www.example.com/ - https://www.example.com/projects"),
    ).toEqual(["https://www.example.com/", "https://www.example.com/projects"]);
  });

  it("handles new lines, commas, numbering and trailing punctuation", () => {
    expect(parseUrls("1. example.com/a,\n2. <https://example.com/b>.")).toEqual([
      "https://example.com/a",
      "https://example.com/b",
    ]);
  });

  it("drops repeats and words that are not addresses", () => {
    expect(parseUrls("see example.com and https://example.com/ please")).toEqual([
      "https://example.com",
    ]);
  });

  it("returns nothing for text with no address", () => {
    expect(parseUrls("hello there - 1.")).toEqual([]);
  });
});
