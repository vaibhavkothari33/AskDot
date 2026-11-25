import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { isWorkspaceBanned } from "@/server/repositories/moderation";

/** Cached per request, so layouts, pages and API wrappers can all ask. */
export const isSuspended = cache((workspaceId: string) =>
  isWorkspaceBanned(createAdminClient(), workspaceId),
);
