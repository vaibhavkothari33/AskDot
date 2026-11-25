import type { Metadata } from "next";
import { PortfolioSetup } from "@/components/assistant/portfolio-setup";
import { PageHeader } from "@/components/dashboard/page-header";

export const metadata: Metadata = { title: "Portfolio assistant" };

export default function PortfolioAssistantPage() {
  return (
    <div className="max-w-2xl">
      <PageHeader
        back={{ href: "/dashboard/assistants", label: "Assistants" }}
        title="Add an AI assistant to your portfolio"
        description="Let the AI you already use write it for you, then check it and publish."
      />
      <PortfolioSetup />
    </div>
  );
}
