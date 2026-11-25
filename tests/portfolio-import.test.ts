import { describe, expect, it } from "vitest";
import { MAX_FAQS, PORTFOLIO_PROMPT, parsePortfolioReply } from "@/lib/portfolio-import";

const good = {
  assistant_name: "Alex's assistant",
  about: "Alex builds web apps.",
  tone: "Friendly.",
  fallback_message: "Please email Alex.",
  welcome_message: "Hi!",
  suggested_questions: ["What has Alex built?"],
  faqs: [{ question: "What are the skills?", answer: "TypeScript and Go." }],
};

const draftOf = (reply: string) => {
  const r = parsePortfolioReply(reply);
  if (!r.ok) throw new Error(r.error);
  return r.draft;
};

describe("parsePortfolioReply", () => {
  it("reads a code block with chatter around it", () => {
    const reply = `Here you go!\n\`\`\`json\n${JSON.stringify(good)}\n\`\`\`\nAnything else?`;
    expect(draftOf(reply)).toEqual(good);
  });

  it("forgives curly quotes and trailing commas", () => {
    const reply = "{ “about”: “Alex builds things.”, }";
    expect(draftOf(reply).about).toBe("Alex builds things.");
  });

  it("trims to our limits and drops broken entries", () => {
    const draft = draftOf(
      JSON.stringify({
        ...good,
        about: "a".repeat(9000),
        assistant_name: 42,
        suggested_questions: ["one", "", 3, "two", "three", "four"],
        faqs: [null, { question: "x" }, ...Array(9).fill(good.faqs[0])],
      }),
    );
    expect(draft.about).toHaveLength(4000);
    expect(draft.assistant_name).toBe("");
    expect(draft.suggested_questions).toEqual(["one", "two", "three"]);
    expect(draft.faqs).toHaveLength(MAX_FAQS);
  });

  it("explains when there is nothing usable", () => {
    for (const reply of ["", "no json here", "{ not json }", "{}"]) {
      expect(parsePortfolioReply(reply).ok).toBe(false);
    }
  });

  it("ships a prompt that forbids inventing facts and matches the parser", () => {
    expect(PORTFOLIO_PROMPT).toMatch(/never guess or invent/i);
    for (const key of Object.keys(good)) expect(PORTFOLIO_PROMPT).toContain(`"${key}"`);
  });
});
