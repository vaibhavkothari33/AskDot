import { Inngest } from "inngest";

/**
 * Inngest client. Locally, run `npx inngest-cli@latest dev` (no keys needed).
 * In production set INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY.
 *
 * v4 defaults to cloud mode (signed requests) even under `next dev`, so dev mode is
 * switched on explicitly, and only when NODE_ENV is exactly "development". It is never
 * on in production, where requests must be signature-verified.
 */
export const inngest = new Inngest({
  id: "chatbot-app",
  isDev: process.env.NODE_ENV === "development",
});

export const INGEST_REQUESTED = "source/ingest.requested";

export interface IngestRequestedData {
  sourceId: string;
  workspaceId: string;
  assistantId: string;
}
