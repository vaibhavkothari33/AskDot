/**
 * "Fill it with your AI": the owner copies a prompt into ChatGPT, Claude or similar, which already
 * knows a lot about them, and pastes the reply back. Pure functions: the reply is untrusted text,
 * so it is only ever parsed as JSON, trimmed to our limits and shown for review before saving.
 */
import { z } from "zod";
import { LIMITS } from "@/lib/limits";

export const MAX_FAQS = 4;
export const MAX_QUESTIONS = 3;

export const PORTFOLIO_PROMPT = `I am adding an AI assistant to my portfolio website. It will answer visitors' questions about me, my work and how to contact me. Write the content for it.

Rules:
- Use only facts you actually know about me from our conversations, memory, or what I paste below. Never guess or invent anything: no made-up employers, dates, numbers, links or email addresses.
- If something important is missing, first ask me up to 5 short questions, then wait for my answers.
- Write about me in the third person ("Alex builds..."), because the assistant speaks about me, not as me.
- Only include contact details I am happy to show publicly on my website.

When you are ready, reply with ONE code block of valid JSON in exactly this shape, and nothing else:

\`\`\`json
{
  "assistant_name": "Alex's assistant",
  "about": "Who I am, what I do, current role, main skills and notable projects. Plain sentences, under 3500 characters.",
  "tone": "How the assistant should sound, for example: friendly and brief.",
  "fallback_message": "What to say when it does not know, including how to reach me.",
  "welcome_message": "The first message visitors see, under 250 characters.",
  "suggested_questions": ["Up to 3 short questions a visitor might ask"],
  "faqs": [
    { "question": "Experience, projects, skills or contact", "answer": "A detailed, factual answer" }
  ]
}
\`\`\`

Give at most ${MAX_FAQS} faqs, covering experience, projects, skills, and contact or hiring.

Anything extra about me:
`;

/** Text trimmed to a limit; anything that is not text becomes empty. */
const short = (max: number) =>
  z
    .unknown()
    .optional()
    .transform((v) => (typeof v === "string" ? v.trim().slice(0, max).trim() : ""));

const list = <T>(item: (v: unknown) => T | null, max: number) =>
  z
    .unknown()
    .optional()
    .transform((v) =>
      (Array.isArray(v) ? v : [])
        .map(item)
        .filter((x): x is T => x !== null)
        .slice(0, max),
    );

const question = (v: unknown) => {
  const q = typeof v === "string" ? v.trim().slice(0, 100).trim() : "";
  return q || null;
};

const faq = (v: unknown) => {
  const o = (v ?? {}) as { question?: unknown; answer?: unknown };
  const q = short(LIMITS.faq.maxQuestionChars).parse(o.question);
  const a = short(LIMITS.faq.maxAnswerChars).parse(o.answer);
  return q.length >= 3 && a.length >= 3 ? { question: q, answer: a } : null;
};

const replySchema = z.object({
  assistant_name: short(120),
  about: short(4000),
  tone: short(8000),
  fallback_message: short(1000),
  welcome_message: short(300),
  suggested_questions: list(question, MAX_QUESTIONS),
  faqs: list(faq, MAX_FAQS),
});

export type PortfolioDraft = z.infer<typeof replySchema>;

export type ParseResult =
  { ok: true; draft: PortfolioDraft } | { ok: false; error: string };

const NOT_FOUND =
  "We couldn't read that. Paste the whole reply, including the part between { and }.";

/** Accepts the code block alone or a whole reply with chatter around it. */
export function parsePortfolioReply(reply: string): ParseResult {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) return { ok: false, error: NOT_FOUND };

  const body = reply.slice(start, end + 1);
  let data: unknown;
  for (const candidate of [
    body,
    // some apps "smarten" quotes or leave a trailing comma
    body.replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, "$1"),
  ]) {
    try {
      data = JSON.parse(candidate);
      break;
    } catch {
      // try the next form
    }
  }
  if (!data || typeof data !== "object") return { ok: false, error: NOT_FOUND };

  const draft = replySchema.parse(data);
  if (!draft.about && draft.faqs.length === 0) {
    return {
      ok: false,
      error: "That reply has nothing about you. Ask your AI to fill in the details.",
    };
  }
  return { ok: true, draft };
}
