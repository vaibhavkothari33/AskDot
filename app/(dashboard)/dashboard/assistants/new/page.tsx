import type { Metadata } from "next";
import { PortfolioLink } from "@/components/assistant/portfolio-link";
import { AssistantForm } from "@/components/assistant/assistant-form";
import { PageHeader } from "@/components/dashboard/page-header";
import { Card } from "@/components/ui/card";
import { createAssistantAction } from "@/features/assistants/actions";

export const metadata: Metadata = { title: "New assistant" };

export default function NewAssistantPage() {
  return (
    <div className="max-w-2xl">
      <PageHeader
        back={{ href: "/dashboard/assistants", label: "Assistants" }}
        title="New assistant"
        description="Give it a name and tell it about your business. You can change everything later."
      />
      <PortfolioLink className="mb-5" />
      <Card>
        <AssistantForm
          action={createAssistantAction}
          submitLabel="Create assistant"
          compact
          cancelHref="/dashboard/assistants"
        />
      </Card>
    </div>
  );
}
