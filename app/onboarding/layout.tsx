import type { Metadata } from "next";
import { PRIVATE_ROBOTS } from "@/lib/seo";

// The signed-in setup flow has nothing for search engines.
export const metadata: Metadata = { robots: PRIVATE_ROBOTS };

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
