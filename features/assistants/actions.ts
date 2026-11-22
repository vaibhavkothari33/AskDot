"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireWorkspaceContext } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { logger } from "@/lib/logger";
import {
  assistantStatusSchema,
  createAssistantSchema,
  updateAssistantSchema,
  uuidSchema,
} from "@/lib/validation/assistants";
import {
  createAssistantForWorkspace,
  deleteAssistantForWorkspace,
  updateAssistantForWorkspace,
} from "@/server/services/assistants";

export interface FormState {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  saved?: boolean;
}

const FIELDS = [
  "name",
  "business_description",
  "instructions",
  "language",
  "fallback_message",
] as const;

function fromForm(fd: FormData) {
  return Object.fromEntries(FIELDS.map((k) => [k, String(fd.get(k) ?? "")]));
}

function failure(err: unknown): FormState {
  if (err instanceof z.ZodError) return { fieldErrors: z.flattenError(err).fieldErrors };
  if (err instanceof AppError) return { error: err.message };
  logger.error("assistant_action_failed", {
    message: err instanceof Error ? err.message : "unknown",
  });
  return { error: "Something went wrong. Please try again." };
}

export async function createAssistantAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  let id: string;
  try {
    const input = createAssistantSchema.parse(fromForm(fd));
    id = (await createAssistantForWorkspace(ctx, input)).id;
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/dashboard/assistants");
  redirect(`/dashboard/assistants/${id}`);
}

export async function updateAssistantAction(
  assistantId: string,
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  try {
    const id = uuidSchema.parse(assistantId);
    const patch = updateAssistantSchema.parse(fromForm(fd));
    await updateAssistantForWorkspace(ctx, id, patch);
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/dashboard/assistants");
  revalidatePath(`/dashboard/assistants/${assistantId}`);
  return { saved: true };
}

export async function setAssistantStatusAction(
  assistantId: string,
  status: string,
): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  try {
    await updateAssistantForWorkspace(ctx, uuidSchema.parse(assistantId), {
      status: assistantStatusSchema.parse(status),
    });
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/dashboard/assistants");
  revalidatePath(`/dashboard/assistants/${assistantId}`);
  return { saved: true };
}

export async function deleteAssistantAction(assistantId: string): Promise<FormState> {
  const ctx = await requireWorkspaceContext();
  try {
    await deleteAssistantForWorkspace(ctx, uuidSchema.parse(assistantId));
  } catch (err) {
    return failure(err);
  }
  revalidatePath("/dashboard/assistants");
  redirect("/dashboard/assistants");
}
