import { serve } from "inngest/next";
import { inngest } from "@/jobs/client";
import { functions } from "@/jobs";

// Inngest calls this endpoint to run job steps. In production requests are
// verified with INNGEST_SIGNING_KEY; locally the Inngest dev server calls it.
export const { GET, POST, PUT } = serve({ client: inngest, functions });
