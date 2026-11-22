/**
 * Product naming is provisional. Override via NEXT_PUBLIC_PRODUCT_NAME
 * until branding is finalised.
 */
export const productConfig = {
  name: process.env.NEXT_PUBLIC_PRODUCT_NAME?.trim() || "Assistly",
  tagline: "Add an AI assistant to your website in minutes.",
  description:
    "Add an AI assistant to your website in minutes. No AI expertise required.",
} as const;
