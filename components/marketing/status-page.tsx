import { Dot } from "@/components/brand/dot";
import { Logo } from "@/components/brand/logo";

interface StatusPageProps {
  /** Small code shown above the title, e.g. "404". */
  code?: string;
  title: string;
  subtitle: string;
  body: string;
  actions: React.ReactNode;
  /** Optional visual below the content (e.g. the crowd illustration). */
  footer?: React.ReactNode;
}

/** Shared layout for 404 and error screens. */
export function StatusPage({
  code,
  title,
  subtitle,
  body,
  actions,
  footer,
}: StatusPageProps) {
  return (
    <div data-light-only className="flex min-h-svh flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
        <Logo />
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-8 text-center sm:px-6">
        <Dot pose="puzzled" className="mb-6 w-28 sm:w-32" />
        {code && (
          <p className="border-border bg-surface text-muted-foreground rounded-full border px-3 py-1 text-xs tabular-nums">
            {code}
          </p>
        )}
        <h1 className="mt-6 text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-6xl">
          {title}
          <span className="text-muted-foreground block">{subtitle}</span>
        </h1>
        <p className="text-muted-foreground mt-5 max-w-md text-base text-pretty sm:text-lg">
          {body}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">{actions}</div>
      </main>

      {/* The border is the floor the people stand on. */}
      {footer && <div className="border-border border-b px-4 sm:px-6">{footer}</div>}
    </div>
  );
}
