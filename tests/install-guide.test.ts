import { describe, expect, it } from "vitest";
import {
  BOT_ID_PLACEHOLDER,
  agentMarkdown,
  frameworks,
  safeBotId,
} from "@/lib/install-guide";

const BASE = "https://askdot.example";
const BOT = "bot_3f9a1c27d4e85b6a0c12";

describe("safeBotId", () => {
  it("accepts a real public id", () => {
    expect(safeBotId(` ${BOT} `)).toBe(BOT);
  });

  it("never writes anything else into code people will run", () => {
    for (const bad of [
      '"></script><script>alert(1)</script>',
      "bot_123",
      "BOT_X",
      "",
      null,
    ]) {
      expect(safeBotId(bad)).toBe(BOT_ID_PLACEHOLDER);
    }
  });
});

describe("framework instructions", () => {
  const list = frameworks(BASE, BOT);

  it("covers the main stacks with unique ids", () => {
    const ids = list.map((f) => f.id);
    expect(ids).toEqual(
      expect.arrayContaining(["html", "nextjs", "react", "vue", "angular"]),
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every framework loads the widget from our address and passes the bot id", () => {
    for (const f of list) {
      const code = f.blocks.map((b) => b.code).join("\n");
      expect(code, f.id).toContain(`${BASE}/widget.js`);
      expect(code, f.id).toContain("data-bot-id");
      expect(code, f.id).toContain(BOT);
    }
  });
});

describe("agent copy", () => {
  it("tells the agent to ask for the id, not invent one, when none was given", () => {
    const md = agentMarkdown(BASE, BOT_ID_PLACEHOLDER);
    expect(md).toContain("Ask the user for their bot ID");
    expect(md).toContain("Never invent one");
  });

  it("includes the given id and every framework section", () => {
    const md = agentMarkdown(BASE, BOT);
    expect(md).toContain(`The bot ID is ${BOT}`);
    for (const f of frameworks(BASE, BOT)) expect(md).toContain(`### ${f.label}`);
    expect(md.match(/```/g)!.length % 2).toBe(0);
  });
});
