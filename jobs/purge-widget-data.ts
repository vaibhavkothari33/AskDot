import "server-only";
import { LIMITS } from "@/lib/limits";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { purgeRateLimits, purgeWidgetConversations } from "@/server/repositories/widget";
import { inngest } from "./client";

/** Visitor chats are personal data: delete them after the retention period (their messages cascade). */
export const purgeWidgetConversationsJob = inngest.createFunction(
  {
    id: "purge-widget-conversations",
    triggers: [{ cron: "0 3 * * *" }], // daily, 03:00 UTC
    concurrency: 1,
    retries: 2,
  },
  async ({ step }) => {
    const removed = await step.run("delete-old-visitor-chats", async () => {
      const cutoff = new Date(
        Date.now() - LIMITS.widget.retentionDays * 24 * 60 * 60 * 1000,
      ).toISOString();
      return purgeWidgetConversations(createAdminClient(), cutoff);
    });
    logger.info("widget_conversations_purged", {
      removed,
      retentionDays: LIMITS.widget.retentionDays,
    });
    return { removed };
  },
);

/** Old rate-limit windows are useless after a day or two. Keep the table small. */
export const purgeRateLimitsJob = inngest.createFunction(
  {
    id: "purge-rate-limits",
    triggers: [{ cron: "15 * * * *" }], // hourly
    concurrency: 1,
    retries: 2,
  },
  async ({ step }) => {
    const removed = await step.run("delete-old-windows", () =>
      purgeRateLimits(createAdminClient()),
    );
    return { removed };
  },
);
