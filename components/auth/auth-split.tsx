import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/brand/theme-toggle";
import { Showcase } from "@/components/auth/showcase";

interface Props {
  children: React.ReactNode;
  /** Small print pinned to the bottom of the form column. */
  footnote?: string;
  /** Decoration standing just above the footnote. */
  floor?: React.ReactNode;
}

/** Form on the left, product showcase on the right (single column on mobile). */
export function AuthSplit({ children, footnote, floor }: Props) {
  return (
    <div className="grid min-h-svh flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div className="flex flex-col">
        <header className="flex items-center justify-between px-6 py-5 sm:px-10">
          <Logo />
          <ThemeToggle />
        </header>
        <main className="flex flex-1 items-center justify-center px-6 sm:px-10">
          <div className="w-full max-w-sm">{children}</div>
        </main>
        {floor}
        <p className="text-muted-foreground px-6 py-6 text-center text-xs sm:px-10">
          {footnote ?? " "}
        </p>
      </div>
      <Showcase />
    </div>
  );
}
