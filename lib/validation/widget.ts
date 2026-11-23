import { z } from "zod";

const text = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .min(min, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`);

export const DEFAULT_WIDGET = {
  title: "Chat with us",
  accent_color: "#3978f6",
  position: "right" as const,
  welcome_message: "Hi! Ask me anything.",
  input_placeholder: "Type your question…",
  suggested_questions: [] as string[],
  show_branding: true,
};

export const widgetFieldsSchema = z.object({
  title: text(1, 60, "Title"),
  accent_color: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #3978F6"),
  position: z.enum(["left", "right"]),
  welcome_message: text(1, 300, "Welcome message"),
  input_placeholder: text(1, 80, "Placeholder"),
  suggested_questions: z
    .array(text(1, 100, "Question"))
    .max(3, "Add at most 3 suggested questions"),
});

/** PATCH: only the fields that were sent change. */
export const updateWidgetSchema = widgetFieldsSchema
  .partial()
  .refine((v) => Object.keys(v).length > 0, "No fields to update");

export const addDomainSchema = z.object({
  domain: z.string().trim().min(1, "Enter a website address").max(300),
});

export const MAX_DOMAINS_PER_ASSISTANT = 10;

export type WidgetFields = z.infer<typeof widgetFieldsSchema>;
export type UpdateWidgetInput = z.infer<typeof updateWidgetSchema>;
