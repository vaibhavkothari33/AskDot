"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/admin";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import {
  reinstateWorkspace,
  setWorkspacePlan,
  suspendWorkspace,
} from "@/server/services/admin";

export interface AdminFormState {
  error?: string;
  saved?: string;
}

const schema = z.object({
  workspaceId: z.string().uuid(),
  plan: z.string().min(1).max(20),
});

/** Re-checks admin rights: hiding the page is not authorisation. */
export async function setPlanAction(
  _prev: AdminFormState,
  fd: FormData,
): Promise<AdminFormState> {
  const admin = await requireAdmin();
  try {
    const input = schema.parse({
      workspaceId: String(fd.get("workspaceId") ?? ""),
      plan: String(fd.get("plan") ?? ""),
    });
    await setWorkspacePlan(admin.id, input.workspaceId, input.plan);
    revalidatePath("/admin");
    return { saved: input.plan };
  } catch (err) {
    if (err instanceof z.ZodError) return { error: "Invalid input." };
    if (err instanceof AppError) return { error: err.message };
    logger.error("admin_set_plan_failed", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return { error: "Could not change the plan." };
  }
}

/** Shared by both moderation actions: re-check the admin, validate, run, report safely. */
async function moderate(
  fd: FormData,
  run: (adminId: string, workspaceId: string) => Promise<void>,
): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const id = z.string().uuid().safeParse(fd.get("workspaceId"));
  if (!id.success) return { error: "Invalid input." };
  try {
    await run(admin.id, id.data);
    revalidatePath("/admin");
    return {};
  } catch (err) {
    if (err instanceof AppError) return { error: err.message };
    logger.error("admin_moderation_failed", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return { error: "That did not work. Has migration 0011 been run?" };
  }
}

export async function suspendAction(
  _prev: AdminFormState,
  fd: FormData,
): Promise<AdminFormState> {
  return moderate(fd, (adminId, workspaceId) =>
    suspendWorkspace(adminId, workspaceId, String(fd.get("reason") ?? "")),
  );
}

export async function reinstateAction(
  _prev: AdminFormState,
  fd: FormData,
): Promise<AdminFormState> {
  return moderate(fd, reinstateWorkspace);
}
