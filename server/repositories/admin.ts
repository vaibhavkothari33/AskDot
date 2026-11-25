import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlanId } from "@/lib/plans";

export interface AdminWorkspaceRow {
  workspaceId: string;
  name: string;
  createdAt: string;
  ownerEmail: string | null;
  plan: string | null;
  status: string | null;
  periodEnd: string | null;
  assistants: number;
  sources: number;
  answersMonth: number;
  costMonth: number;
  ownerName: string | null;
  lastSignInAt: string | null;
  answersDay: number;
  conversationsDay: number;
  bannedAt: string | null;
  banReason: string | null;
}

export interface AdminTotals {
  workspaces: number;
  assistants: number;
  sources: number;
  conversations: number;
  answersMonth: number;
  costMonth: number;
}

type Raw = Record<string, string | number | null>;

/** Service-role only: the SQL functions are not callable by browsers. */
export async function adminAccounts(
  admin: SupabaseClient,
  args: {
    monthStart: Date;
    dayStart: Date;
    limit: number;
    offset: number;
    search: string | null;
  },
): Promise<{ rows: AdminWorkspaceRow[]; total: number }> {
  const { data, error } = await admin.rpc("admin_accounts", {
    p_month_start: args.monthStart.toISOString(),
    p_day_start: args.dayStart.toISOString(),
    p_limit: args.limit,
    p_offset: args.offset,
    p_search: args.search,
  });
  if (error) throw error;
  const rows = (data ?? []) as Raw[];
  const str = (v: string | number | null) => (v === null ? null : String(v));
  return {
    total: rows.length > 0 ? Number(rows[0]!.total_count) : 0,
    rows: rows.map((r) => ({
      workspaceId: String(r.workspace_id),
      name: String(r.name),
      createdAt: String(r.created_at),
      ownerEmail: str(r.owner_email),
      ownerName: str(r.owner_name),
      lastSignInAt: str(r.last_sign_in_at),
      plan: str(r.plan),
      status: str(r.status),
      periodEnd: str(r.period_end),
      assistants: Number(r.assistants),
      sources: Number(r.sources),
      answersMonth: Number(r.answers_month),
      answersDay: Number(r.answers_day),
      conversationsDay: Number(r.conversations_day),
      costMonth: Number(r.cost_month),
      bannedAt: str(r.banned_at),
      banReason: str(r.ban_reason),
    })),
  };
}

export async function adminTotals(
  admin: SupabaseClient,
  monthStart: Date,
): Promise<AdminTotals> {
  const { data, error } = await admin.rpc("admin_totals", {
    p_month_start: monthStart.toISOString(),
  });
  if (error) throw error;
  const r = (Array.isArray(data) ? data[0] : data) as Raw;
  return {
    workspaces: Number(r.workspaces),
    assistants: Number(r.assistants),
    sources: Number(r.sources),
    conversations: Number(r.conversations),
    answersMonth: Number(r.answers_month),
    costMonth: Number(r.cost_month),
  };
}

export async function workspaceExists(
  admin: SupabaseClient,
  workspaceId: string,
): Promise<boolean> {
  const { count, error } = await admin
    .from("workspaces")
    .select("id", { count: "exact", head: true })
    .eq("id", workspaceId);
  if (error) throw error;
  return (count ?? 0) > 0;
}

/** Grants a plan by hand (pilots, support). Replaces any existing subscription row. */
export async function upsertSubscription(
  admin: SupabaseClient,
  workspaceId: string,
  plan: PlanId,
) {
  const { error } = await admin.from("subscriptions").upsert(
    {
      workspace_id: workspaceId,
      plan,
      status: "active",
      billing_interval: "month",
      // no period: a manually granted plan has no end until someone changes it
      current_period_start: null,
      current_period_end: null,
      provider: "manual",
    },
    { onConflict: "workspace_id" },
  );
  if (error) throw error;
}
