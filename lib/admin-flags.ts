import type { Plan } from "@/lib/plans";

export interface UsageSnapshot {
  assistants: number;
  sources: number;
  answersMonth: number;
  answersDay: number;
  conversationsDay: number;
}

export interface Flag {
  label: string;
  tone: "danger" | "warn";
}

/** Why an account deserves a look. Pure, so the thresholds are tested in one place. */
export function accountFlags(u: UsageSnapshot, plan: Plan): Flag[] {
  const flags: Flag[] = [];
  const assistants = Math.max(1, u.assistants);
  const dailyCap = plan.dailyPerAssistant * assistants;

  if (u.answersMonth >= plan.monthlyMessages) {
    flags.push({ label: "Monthly limit reached", tone: "danger" });
  } else if (u.answersMonth >= plan.monthlyMessages * 0.8) {
    flags.push({ label: "Near monthly limit", tone: "warn" });
  }
  if (u.answersDay >= dailyCap) flags.push({ label: "Daily cap hit", tone: "danger" });
  // far more chats started than could ever be answered: looks automated
  if (u.conversationsDay > dailyCap * 3) {
    flags.push({ label: "Unusual traffic", tone: "danger" });
  }
  if (u.assistants > plan.assistants) {
    flags.push({ label: "Too many assistants", tone: "warn" });
  }
  if (u.sources > plan.sourcesPerAssistant * assistants) {
    flags.push({ label: "Too many sources", tone: "warn" });
  }
  return flags;
}
