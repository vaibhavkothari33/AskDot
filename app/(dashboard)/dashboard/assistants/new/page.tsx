import Link from "next/link";
import type { Metadata } from "next";
import { AssistantForm } from "@/components/assistant/assistant-form";
import { Card } from "@/components/ui/card";
import { createAssistantAction } from "@/features/assistants/actions";

export const metadata: Metadata = { title: "New assistant" };

export default function NewAssistantPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/dashboard/assistants"
          className="text-muted-foreground hover:text-foreground text-sm"
        >
          ← Assistants
        </Link>
        <h1 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
          New assistant
        </h1>
      </div>
      <Card>
        <AssistantForm action={createAssistantAction} submitLabel="Create assistant" />
      </Card>
    </div>
  );
}
