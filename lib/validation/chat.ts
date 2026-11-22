import { z } from "zod";
import { LIMITS } from "@/lib/limits";

export const chatRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Type a question")
    .max(
      LIMITS.chat.maxQuestionChars,
      `Keep questions under ${LIMITS.chat.maxQuestionChars} characters`,
    ),
  /** Omit to start a new conversation. */
  conversationId: z.string().uuid().optional(),
  /** Unique per send; lets the server reject a duplicate submission. */
  clientMessageId: z.string().uuid(),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;
