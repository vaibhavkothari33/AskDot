import { PLANS } from "@/lib/plans";

/** What the button costs, under every "Build your assistant free". Read from the real plan. */
export function CtaNote({ className }: { className?: string }) {
  const free = PLANS.free;
  return (
    <p className={`text-muted-foreground text-xs text-balance ${className ?? ""}`}>
      Sign in with Google · No card needed · Free: {free.assistants} assistant,{" "}
      {free.monthlyMessages} answers a month
    </p>
  );
}
