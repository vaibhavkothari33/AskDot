import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { findFirstWorkspace } from "@/server/repositories/workspaces";
import { isSuspended } from "@/server/services/suspension";
import type { Workspace } from "@/types/assistant";

export interface WorkspaceContext {
  db: SupabaseClient;
  user: User;
  workspace: Workspace;
}

/** Validated user (JWT checked with Supabase), or null. Cached per request. */
export const getUser = cache(async (): Promise<User | null> => {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  return user;
});

/**
 * Authenticated context. The workspace is derived from the user's own
 * membership, never from a browser-supplied workspace id.
 */
export const getWorkspaceContext = cache(async (): Promise<WorkspaceContext | null> => {
  const user = await getUser();
  if (!user) return null;
  const db = await createClient();
  const workspace = await findFirstWorkspace(db, user.id);
  return workspace ? { db, user, workspace } : null;
});

/** For pages and server actions: redirect instead of returning null. */
export async function requireWorkspaceContext(): Promise<WorkspaceContext> {
  const user = await getUser();
  if (!user) redirect("/login");
  const ctx = await getWorkspaceContext();
  if (!ctx) redirect("/onboarding");
  if (await isSuspended(ctx.workspace.id)) redirect("/suspended");
  return ctx;
}
