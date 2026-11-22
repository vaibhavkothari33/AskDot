import Link from "next/link";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { WidgetPreview } from "@/components/marketing/widget-preview";
import { buttonVariants } from "@/components/ui/button";
import { productConfig } from "@/lib/config";

const STEPS = [
  {
    title: "Add what you know",
    body: "Paste your website address, upload PDFs, or write answers yourself. You see the status of every source.",
  },
  {
    title: "Test it",
    body: "Ask your assistant real questions in a preview. It answers from your content and shows where each answer came from.",
  },
  {
    title: "Paste one snippet",
    body: "Add your domain, copy the snippet, and put it on your site. Conversations show up in your dashboard.",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <section className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 pt-16 text-center sm:px-6 sm:pt-24">
          <h1 className="text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-6xl">
            {productConfig.tagline}
          </h1>
          <p className="text-muted-foreground mt-6 max-w-xl text-base text-pretty sm:text-lg">
            Answer customer questions from your own website and documents. No AI expertise
            required.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/login" className={buttonVariants()}>
              Get started with Google
            </Link>
            <a href="#preview" className={buttonVariants({ variant: "outline" })}>
              See how it looks
            </a>
          </div>
        </section>

        <section
          id="preview"
          className="mx-auto mt-16 w-full max-w-5xl px-4 sm:mt-24 sm:px-6"
        >
          <WidgetPreview />
        </section>

        <section
          id="how-it-works"
          className="mx-auto mt-24 w-full max-w-5xl px-4 sm:mt-32 sm:px-6"
        >
          <h2 className="max-w-md text-2xl font-semibold tracking-tight sm:text-3xl">
            Live on your site in three steps
          </h2>
          <ol className="mt-10 grid gap-8 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="border-border border-t pt-5">
                <p className="text-muted-foreground text-sm tabular-nums">Step {i + 1}</p>
                <h3 className="mt-2 text-lg font-semibold">{s.title}</h3>
                <p className="text-muted-foreground mt-2 text-sm">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section
          id="install"
          className="mx-auto mt-24 w-full max-w-5xl px-4 sm:mt-32 sm:px-6"
        >
          <div className="border-border bg-surface grid gap-8 rounded-[18px] border p-6 sm:p-10 md:grid-cols-[1fr_1.2fr] md:items-center">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                One line of code
              </h2>
              <p className="text-muted-foreground mt-3 text-sm sm:text-base">
                Works on any website. No framework needed, and it never touches your
                page&rsquo;s styles.
              </p>
            </div>
            <pre
              tabIndex={0}
              className="border-border bg-surface-muted overflow-x-auto rounded-xl border p-4 font-mono text-[13px] leading-relaxed"
            >
              <code>{`<script
  src="https://YOUR_WIDGET_CDN/widget.js"
  data-bot-id="bot_a1b2c3d4e5"
  async
></script>`}</code>
            </pre>
          </div>
        </section>

        <section className="mx-auto mt-24 flex w-full max-w-3xl flex-col items-center px-4 text-center sm:mt-32 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            Set up your first assistant today
          </h2>
          <Link href="/login" className={`${buttonVariants()} mt-6`}>
            Get started with Google
          </Link>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
