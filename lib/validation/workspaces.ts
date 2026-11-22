import { z } from "zod";

const optionalHttpUrl = z
  .string()
  .trim()
  .max(2048)
  .transform((v) => (v === "" ? null : /^https?:\/\//i.test(v) ? v : `https://${v}`))
  .refine(
    (v) => {
      if (v === null) return true;
      try {
        const u = new URL(v);
        return (
          (u.protocol === "http:" || u.protocol === "https:") && u.hostname.includes(".")
        );
      } catch {
        return false;
      }
    },
    { message: "Enter a valid website address" },
  );

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(1, "Business name is required").max(120),
  website_url: optionalHttpUrl.default(null),
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
