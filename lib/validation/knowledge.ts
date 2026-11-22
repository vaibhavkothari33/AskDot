import { z } from "zod";
import { LIMITS } from "@/lib/limits";

export const websiteSourceSchema = z.object({
  type: z.literal("website"),
  url: z.string().trim().min(1, "Enter a website address").max(2048),
});

export const faqSourceSchema = z.object({
  type: z.literal("faq"),
  question: z.string().trim().min(3, "Enter a question").max(LIMITS.faq.maxQuestionChars),
  answer: z.string().trim().min(3, "Enter an answer").max(LIMITS.faq.maxAnswerChars),
});

export const createSourceSchema = z.discriminatedUnion("type", [
  websiteSourceSchema,
  faqSourceSchema,
]);

export type CreateSourceInput = z.infer<typeof createSourceSchema>;
