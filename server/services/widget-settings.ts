import "server-only";
import { DomainError, normalizeDomainInput } from "@/lib/domains";
import { AppError } from "@/lib/errors";
import { LIMITS } from "@/lib/limits";
import { createAdminClient } from "@/lib/supabase/admin";
import type { WorkspaceContext } from "@/lib/auth/session";
import { DEFAULT_WIDGET, type UpdateWidgetInput } from "@/lib/validation/widget";
import {
  addDomain,
  currentWindowHits,
  getWidgetConfig,
  listDomains,
  removeDomain,
  upsertWidgetConfig,
  type WidgetConfigRow,
} from "@/server/repositories/widget";
import type { Plan } from "@/lib/plans";
import { getAssistantOrThrow } from "@/server/services/assistants";
import { getPlanFor, limitReached } from "@/server/services/plans";

type Ctx = Pick<WorkspaceContext, "db" | "workspace">;

const domainLimit = (plan: Plan) => plan.domainsPerAssistant;

function withDefaults(row: WidgetConfigRow | null): WidgetConfigRow {
  return row
    ? { ...row, suggested_questions: row.suggested_questions ?? [] }
    : { ...DEFAULT_WIDGET };
}

/** Owner view of an assistant's widget: settings (with defaults), domains, and today's usage. */
export async function getWidgetSettings(ctx: Ctx, assistantId: string) {
  const assistant = await getAssistantOrThrow(ctx, assistantId); // membership check
  const [plan, config, domains, usedToday] = await Promise.all([
    getPlanFor(ctx.db, ctx.workspace.id),
    getWidgetConfig(ctx.db, ctx.workspace.id, assistant.id),
    listDomains(ctx.db, ctx.workspace.id, assistant.id),
    currentWindowHits(
      createAdminClient(),
      `assistant-day:${assistant.id}`,
      LIMITS.widget.assistantPerDay.windowSeconds,
    ),
  ]);
  return {
    assistant: {
      id: assistant.id,
      public_id: assistant.public_id,
      status: assistant.status,
    },
    config: withDefaults(config),
    domains,
    usage: { today: usedToday, dailyCap: plan.dailyPerAssistant },
    limits: { maxDomains: domainLimit(plan) },
    plan: { id: plan.id, name: plan.name },
  };
}

export async function updateWidgetSettings(
  ctx: Ctx,
  assistantId: string,
  patch: UpdateWidgetInput,
) {
  const assistant = await getAssistantOrThrow(ctx, assistantId);
  return withDefaults(
    await upsertWidgetConfig(createAdminClient(), ctx.workspace.id, assistant.id, patch),
  );
}

export async function addAllowedDomain(ctx: Ctx, assistantId: string, raw: string) {
  const assistant = await getAssistantOrThrow(ctx, assistantId);

  let domain: string;
  try {
    domain = normalizeDomainInput(raw);
  } catch (err) {
    if (err instanceof DomainError) throw new AppError("bad_request", err.message);
    throw err;
  }

  const existing = await listDomains(ctx.db, ctx.workspace.id, assistant.id);
  const plan = await getPlanFor(ctx.db, ctx.workspace.id);
  const max = domainLimit(plan);
  if (existing.length >= max) {
    throw limitReached(max === 1 ? "website" : "websites", max, plan.name);
  }
  const created = await addDomain(
    createAdminClient(),
    ctx.workspace.id,
    assistant.id,
    domain,
  );
  if (created === "duplicate")
    throw new AppError("conflict", `${domain} has already been added.`);
  return created;
}

export async function removeAllowedDomain(
  ctx: Ctx,
  assistantId: string,
  domainId: string,
) {
  const assistant = await getAssistantOrThrow(ctx, assistantId);
  const ok = await removeDomain(
    createAdminClient(),
    ctx.workspace.id,
    assistant.id,
    domainId,
  );
  if (!ok) throw new AppError("not_found", "Website not found.");
}

/** How many websites may show this assistant's widget (used by the setup checklist). */
export async function allowedDomainCount(ctx: Ctx, assistantId: string) {
  return (await listDomains(ctx.db, ctx.workspace.id, assistantId)).length;
}
