import Link from "next/link";
import { notFound } from "next/navigation";
import { AssistantControls } from "@/components/assistant/assistant-controls";
import { AssistantForm } from "@/components/assistant/assistant-form";
import { StatusBadge } from "@/components/assistant/status-badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { updateAssistantAction } from "@/features/assistants/actions";
import { requireWorkspaceContext } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { uuidSchema } from "@/lib/validation/assistants";
import { getAssistantOrThrow } from "@/server/services/assistants";

export default async function AssistantPage(
  props: PageProps<"/dashboard/assistants/[assistantId]">,
) {
  const { assistantId } = await props.params;
  if (!uuidSchema.safeParse(assistantId).success) notFound();
  const ctx = await requireWorkspaceContext();

  let assistant;
  try {
    assistant = await getAssistantOrThrow(ctx, assistantId);
  } catch (err) {
    if (err instanceof AppError && err.code === "not_found") notFound();
    throw err;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          href="/dashboard/assistants"
          className="text-muted-foreground hover:text-foreground text-sm"
        >
          ← Assistants
        </Link>
        <div className="mt-2 flex items-center gap-3">
          <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">
            {assistant.name}
          </h1>
          <StatusBadge status={assistant.status} />
        </div>
      </div>

      <Card>
        <CardTitle>Status</CardTitle>
        <CardDescription>
          Publishing makes the assistant available once the widget is installed (coming
          soon). Public ID:{" "}
          <code className="font-mono text-xs">{assistant.public_id}</code>
        </CardDescription>
        <div className="mt-4">
          <AssistantControls assistantId={assistant.id} status={assistant.status} />
        </div>
      </Card>

      <Card>
        <CardTitle className="mb-4">Settings</CardTitle>
        <AssistantForm
          action={updateAssistantAction.bind(null, assistant.id)}
          assistant={assistant}
          submitLabel="Save changes"
        />
      </Card>
    </div>
  );
}
