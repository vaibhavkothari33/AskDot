import { z } from "zod";

export const DEFAULT_FALLBACK =
  "Sorry, I could not find that. Please contact us directly.";

export const assistantStatusSchema = z.enum(["draft", "published", "paused"]);

const name = z.string().trim().min(1, "Name is required").max(120);
const businessDescription = z.string().trim().max(4000);
const instructions = z.string().trim().max(8000);
const language = z.string().trim().min(2).max(16);
const fallbackMessage = z
  .string()
  .trim()
  .min(1, "Fallback message is required")
  .max(1000);

export const createAssistantSchema = z.object({
  name,
  business_description: businessDescription.default(""),
  instructions: instructions.default(""),
  language: language.default("en"),
  fallback_message: fallbackMessage.default(DEFAULT_FALLBACK),
});

// No defaults here: a PATCH must only touch fields that were sent.
export const updateAssistantSchema = z
  .object({
    name,
    business_description: businessDescription,
    instructions,
    language,
    fallback_message: fallbackMessage,
    status: assistantStatusSchema,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "No fields to update");

export const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const uuidSchema = z.string().uuid();

export type CreateAssistantInput = z.infer<typeof createAssistantSchema>;
export type UpdateAssistantInput = z.infer<typeof updateAssistantSchema>;
