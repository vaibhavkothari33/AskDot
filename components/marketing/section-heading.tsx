import { cn } from "@/lib/utils";

interface Props {
  /** First line, full strength. */
  title: string;
  /** Second line, muted: finishes the thought. */
  subtitle: string;
  body?: string;
  /** Small label above the title, such as "01 · The problem". */
  eyebrow?: string;
  as?: "h1" | "h2";
  className?: string;
}

/** Two-line heading: dark line, then a muted line. Centred, with a short supporting paragraph. */
export function SectionHeading({
  title,
  subtitle,
  body,
  eyebrow,
  as: Tag = "h2",
  className,
}: Props) {
  return (
    <div
      className={cn(
        "mx-auto flex max-w-2xl flex-col items-center text-center",
        className,
      )}
    >
      {eyebrow && (
        <p className="text-muted-foreground mb-4 text-xs font-semibold tracking-[0.14em] uppercase">
          {eyebrow}
        </p>
      )}
      <Tag className="text-3xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl">
        {title}
        <span className="text-muted-foreground block">{subtitle}</span>
      </Tag>
      {body && (
        <p className="text-muted-foreground mt-5 max-w-xl text-base text-pretty sm:text-lg">
          {body}
        </p>
      )}
    </div>
  );
}
