import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Transcript } from "@/components/conversations/transcript";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge } from "@/components/ui/badge";
import { requireWorkspaceContext } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { getAssistantOrThrow } from "@/server/services/assistants";
import { getConversationOrThrow } from "@/server/services/conversations";

export const metadata: Metadata = { title: "Conversation" };

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
  // A malformed id would be a database error, not a 404.
  if (!z.string().uuid().safeParse(conversationId).success) notFound();
  const ctx = await requireWorkspaceContext();

  let data;
  try {
    data = await getConversationOrThrow(ctx, conversationId);
  } catch (err) {
    if (err instanceof AppError && err.code === "not_found") notFound();
    throw err;
  }
  const { conversation, messages } = data;
  const assistant = await getAssistantOrThrow(ctx, conversation.assistant_id).catch(
    () => null,
  );

  return (
    <>
      <PageHeader
        back={{ href: "/dashboard/conversations", label: "All conversations" }}
        title={conversation.title || "Untitled conversation"}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span>{assistant?.name ?? "Deleted assistant"}</span>
            <Badge>{conversation.channel === "widget" ? "Website" : "Preview"}</Badge>
            <span>Started {formatDateTime(conversation.created_at)}</span>
          </span>
        }
      />
      <Transcript messages={messages} />
    </>
  );
}
