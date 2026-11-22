"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getUser } from "@/lib/auth/session";
import { logger } from "@/lib/logger";
import { createClient } from "@/lib/supabase/server";
import { createWorkspaceSchema } from "@/lib/validation/workspaces";
import { createWorkspaceRpc } from "@/server/repositories/workspaces";
import type { FormState } from "@/features/assistants/actions";

export async function createWorkspaceAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login");
  try {
    const input = createWorkspaceSchema.parse({
      name: String(fd.get("name") ?? ""),
      website_url: String(fd.get("website_url") ?? ""),
    });
    await createWorkspaceRpc(await createClient(), input);
  } catch (err) {
    if (err instanceof z.ZodError)
      return { fieldErrors: z.flattenError(err).fieldErrors };
    logger.error("create_workspace_failed", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return { error: "Could not create your workspace. Please try again." };
  }
  redirect("/onboarding/assistant");
}
