/**
 * Greetings, thanks and goodbyes need no knowledge lookup (and the fallback message
 * would read oddly for them). Only EXACT short phrases match, so "hi, what are your
 * hours?" still goes through the normal grounded pipeline. English only for now.
 */
const GREETING = new Set([
  "hi",
  "hii",
  "hey",
  "hiya",
  "hello",
  "hello there",
  "hi there",
  "hey there",
  "good morning",
  "good afternoon",
  "good evening",
]);
const THANKS = new Set([
  "thanks",
  "thank you",
  "thank you so much",
  "thanks a lot",
  "thanks so much",
  "thx",
  "ty",
  "cheers",
  "many thanks",
]);
const FAREWELL = new Set([
  "bye",
  "goodbye",
  "bye bye",
  "see you",
  "see ya",
  "that's all",
  "thats all",
]);

export type SmallTalk = "greeting" | "thanks" | "farewell";

function normalise(message: string): string {
  return message
    .toLowerCase()
    .replace(/[!.?,;:]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectSmallTalk(message: string, language: string): SmallTalk | null {
  if (!/^en(-|_|$)/i.test(language) || message.length > 40) return null;
  const m = normalise(message);
  if (GREETING.has(m)) return "greeting";
  if (THANKS.has(m)) return "thanks";
  if (FAREWELL.has(m)) return "farewell";
  return null;
}

export const SMALL_TALK_REPLIES: Record<SmallTalk, string> = {
  greeting: "Hi! How can I help you today?",
  thanks: "You're welcome! Is there anything else I can help with?",
  farewell: "Goodbye! Come back any time if you have more questions.",
};
