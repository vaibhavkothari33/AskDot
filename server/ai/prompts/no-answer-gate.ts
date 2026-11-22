import { NO_ANSWER } from "./assistant-prompt";

/**
 * Watches the first characters of a streamed reply to decide whether the model
 * answered or declared "no answer". Held-back text is released as soon as it is
 * clear it is a real answer, so streaming still starts promptly.
 */
export function createNoAnswerGate() {
  let buffer = "";
  let decision: "answer" | "no_answer" | null = null;

  /** Returns text to show now ("" while undecided or after a no-answer decision). */
  function push(delta: string): string {
    if (decision === "no_answer") return "";
    if (decision === "answer") return delta;

    buffer += delta;
    const head = buffer.trimStart();
    if (head.startsWith(NO_ANSWER)) {
      decision = "no_answer";
      return "";
    }
    // still could become the marker: keep holding
    if (head.length < NO_ANSWER.length && NO_ANSWER.startsWith(head)) return "";

    decision = "answer";
    const out = buffer;
    buffer = "";
    return out;
  }

  /** Call when the stream ends, to release anything still held. */
  function end(): string {
    if (decision === null) {
      decision = "answer";
      const out = buffer;
      buffer = "";
      return out;
    }
    return "";
  }

  return {
    push,
    end,
    get isNoAnswer() {
      return decision === "no_answer";
    },
  };
}
