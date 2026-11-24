import { cn } from "@/lib/utils";

/**
 * Big, calm building blocks for the landing page: a headline that fills the left side with a short
 * paragraph on the right, and large soft cards that each hold a small piece of the product.
 */

interface SplitHeadingProps {
  /** Small label above the headline, such as "01 · The problem". */
  eyebrow?: string;
  /** First line, full strength. */
  title: string;
  /** Second line, muted. */
  muted?: string;
  /** The paragraph on the right. */
  body?: string;
  id?: string;
}

export function SplitHeading({ eyebrow, title, muted, body, id }: SplitHeadingProps) {
  return (
    <header className="grid items-end gap-6 md:grid-cols-[1.7fr_1fr] md:gap-16">
      <div>
        {eyebrow && (
          <p className="text-muted-foreground mb-5 text-xs font-semibold tracking-[0.14em] uppercase">
            {eyebrow}
          </p>
        )}
        <h2
          id={id}
          className="text-[clamp(34px,4.9vw,66px)] leading-[0.98] font-semibold tracking-[-0.05em] text-balance"
        >
          {title}
          {muted && <span className="text-muted-foreground block">{muted}</span>}
        </h2>
      </div>
      {body && (
        <p className="text-foreground/65 max-w-md text-lg leading-relaxed text-pretty md:justify-self-end md:pb-3 md:text-xl">
          {body}
        </p>
      )}
    </header>
  );
}

export function BentoGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("mt-10 grid grid-cols-1 gap-4 sm:mt-14 md:grid-cols-2", className)}
    >
      {children}
    </div>
  );
}

interface BentoCardProps {
  title: string;
  body: string;
  /** The product panel shown under the text. Omit for a text-only card. */
  children?: React.ReactNode;
  className?: string;
}

/** A large pale card: title and a line of text on top, a white product panel underneath. */
export function BentoCard({ title, body, children, className }: BentoCardProps) {
  return (
    <article
      className={cn(
        "flex h-full flex-col rounded-[28px] bg-[color-mix(in_srgb,var(--foreground)_5%,var(--background))] p-6 sm:rounded-[36px] sm:p-9",
        className,
      )}
    >
      <h3 className="text-2xl leading-tight font-semibold tracking-[-0.03em] sm:text-[28px]">
        {title}
      </h3>
      <p className="text-foreground/65 mt-3 max-w-[40ch] text-base leading-snug text-pretty sm:text-lg">
        {body}
      </p>
      {children && (
        <div className="mt-auto pt-8 sm:pt-10">
          <div className="bg-surface rounded-[22px] p-4 sm:rounded-[26px] sm:p-6">
            {children}
          </div>
        </div>
      )}
    </article>
  );
}

/** A wide card: text on the left, the content (not boxed) on the right. */
export function BentoWide({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <article className="grid items-center gap-8 rounded-[28px] bg-[color-mix(in_srgb,var(--foreground)_5%,var(--background))] p-6 sm:rounded-[36px] sm:p-9 md:grid-cols-[1fr_1.3fr] md:gap-12">
      <div>
        <h3 className="text-2xl leading-tight font-semibold tracking-[-0.03em] sm:text-[28px]">
          {title}
        </h3>
        <p className="text-foreground/65 mt-3 max-w-[40ch] text-base leading-snug text-pretty sm:text-lg">
          {body}
        </p>
      </div>
      <div className="min-w-0">{children}</div>
    </article>
  );
}
