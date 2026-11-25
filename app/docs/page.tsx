import type { Metadata } from "next";
import Link from "next/link";
import { Dot } from "@/components/brand/dot";
import { InstallGuide } from "@/components/docs/install-guide";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { buttonVariants } from "@/components/ui/button";
import { BEFORE_YOU_START, CHECKS, TROUBLESHOOTING } from "@/lib/install-guide";
import { widgetBaseUrl } from "@/lib/widget-snippet";

const TITLE = "Add the chat widget to your website";
const DESCRIPTION =
  "Step-by-step install guide for the chat widget: plain HTML, Next.js, React, Vue, Angular, SvelteKit, Astro and site builders, plus a copy for coding agents.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/docs" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/docs" },
};

const h2 = "text-2xl font-semibold tracking-[-0.03em] sm:text-3xl";

export default function DocsPage() {
  const base = widgetBaseUrl({
    widgetUrl: process.env.NEXT_PUBLIC_WIDGET_URL,
    appUrl: process.env.NEXT_PUBLIC_APP_URL,
  });

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl px-4 pt-12 sm:px-6 sm:pt-20">
        <Dot pose="wave" className="mb-4 w-20" />
        <p className="text-muted-foreground text-xs font-semibold tracking-[0.14em] uppercase">
          Docs
        </p>
        <h1 className="mt-4 text-[clamp(34px,5vw,60px)] leading-[1.02] font-semibold tracking-[-0.045em] text-balance">
          Add the chat to your website.
        </h1>
        <p className="text-foreground/65 mt-5 max-w-2xl text-lg">
          It is one script tag. There is no package to install, and it keeps its styles
          separate from your page.
        </p>

        <section aria-labelledby="before" className="mt-14">
          <h2 id="before" className={h2}>
            1. Before you start
          </h2>
          <ol className="mt-5 space-y-3">
            {BEFORE_YOU_START.map((s, i) => (
              <li key={s} className="flex gap-3">
                <span className="bg-surface border-border flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs">
                  {i + 1}
                </span>
                <span className="text-foreground/80 pt-0.5">{s}</span>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="install" className="mt-14">
          <h2 id="install" className={`${h2} mb-5`}>
            2. Add the code
          </h2>
          <InstallGuide base={base} />
        </section>

        <section aria-labelledby="check" className="mt-14">
          <h2 id="check" className={h2}>
            3. Check it works
          </h2>
          <ul className="text-foreground/80 mt-5 list-disc space-y-2 pl-5">
            {CHECKS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="options" className="mt-14">
          <h2 id="options" className={h2}>
            Options
          </h2>
          <p className="text-foreground/80 mt-4">
            Colour, title, position, welcome message and starter questions are set in the
            dashboard under <strong>Appearance</strong>, with no code change. Add{" "}
            <code className="bg-surface-muted rounded px-1.5 py-0.5 text-sm">
              data-open=&quot;true&quot;
            </code>{" "}
            to the script tag to open the chat when the page loads.
          </p>
        </section>

        <section aria-labelledby="trouble" className="mt-14">
          <h2 id="trouble" className={h2}>
            Troubleshooting
          </h2>
          <dl className="border-border divide-border mt-5 divide-y border-y">
            {TROUBLESHOOTING.map((t) => (
              <div
                key={t.problem}
                className="grid gap-1 py-4 sm:grid-cols-[1fr_2fr] sm:gap-6"
              >
                <dt className="font-medium">{t.problem}</dt>
                <dd className="text-muted-foreground text-sm leading-relaxed">{t.fix}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="mt-14 flex flex-wrap gap-3">
          <Link href="/login" className={buttonVariants()}>
            Create your assistant
          </Link>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Back to home
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
