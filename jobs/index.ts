import { ingestSource } from "./ingest-source";
import { purgeRateLimitsJob, purgeWidgetConversationsJob } from "./purge-widget-data";

/** Every Inngest function served by /api/inngest. */
export const functions = [ingestSource, purgeWidgetConversationsJob, purgeRateLimitsJob];
