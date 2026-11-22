import Link from "next/link";
import { Check } from "lucide-react";
import { Crowd } from "@/components/marketing/crowd";
import { Faq } from "@/components/marketing/faq";
import {
  BeforeAfter,
  CustomiseAndConversations,
  FallbackDemo,
  SourceStrip,
} from "@/components/marketing/mocks";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeading } from "@/components/marketing/section-heading";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { WidgetPreview } from "@/components/marketing/widget-preview";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { productConfig } from "@/lib/config";

const STEPS = [
  {
    title: "Add what you know",
    body: "Paste your website address, upload PDFs, or write answers yourself. You can see the status of every source.",
  },
  {
    title: "Test it",
    body: "Ask your assistant real questions in a preview. It answers from your content and shows where each answer came from.",
  },
  {
    title: "Paste one snippet",
    body: "Add your domain, copy the snippet, and put it on your site. Conversations appear in your dashboard.",
  },
];

const REASSURANCE = [
  "No AI expertise needed",
  "One snippet to install",
  "You set its tone and fallback",
];

const section = "mx-auto mt-28 w-full max-w-5xl px-4 sm:mt-40 sm:px-6";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto flex w-full max-w-3xl flex-col items-center px-4 pt-14 text-center sm:px-6 sm:pt-20">
          <Reveal>
            <Badge className="bg-surface">Early access</Badge>
          </Reveal>
          <Reveal delay={80}>
            <h1 className="mt-6 text-4xl leading-[1.06] font-semibold tracking-tight text-balance sm:text-6xl">
              Add an AI assistant to your website
              <span className="text-muted-foreground block">in minutes.</span>
            </h1>
          </Reveal>
          <Reveal delay={160}>
            <p className="text-muted-foreground mt-6 max-w-xl text-base text-pretty sm:text-lg">
              {productConfig.name} reads your website and documents, then answers your
              customers&rsquo; questions on your site and shows where each answer came
              from.
            </p>
          </Reveal>
          <Reveal delay={240}>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/login" className={buttonVariants()}>
                Get started with Google
              </Link>
              <a href="#preview" className={buttonVariants({ variant: "outline" })}>
                See how it looks
              </a>
            </div>
          </Reveal>
          <Reveal delay={320}>
            <ul className="text-muted-foreground mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
              {REASSURANCE.map((r) => (
                <li key={r} className="flex items-center gap-1.5">
                  <Check className="text-success size-4" aria-hidden />
                  {r}
                </li>
              ))}
            </ul>
          </Reveal>
        </section>

        <section
          id="preview"
          className="mx-auto mt-14 w-full max-w-5xl px-4 sm:mt-20 sm:px-6"
        >
          <Reveal delay={200}>
            <div className="hero-settle bg-dots border-border rounded-[22px] border p-3 sm:p-5">
              <WidgetPreview />
            </div>
          </Reveal>
        </section>

        {/* Problem */}
        <section className={section}>
          <Reveal>
            <SectionHeading
              title="Tired of answering the same questions?"
              subtitle="Let your website do it."
              body="Opening hours, delivery, bookings, returns. Customers ask the same things every day, and someone on your team answers them one by one."
            />
          </Reveal>
          <Reveal delay={120} className="mt-12">
            <BeforeAfter />
          </Reveal>
        </section>

        {/* Knowledge */}
        <section className={section}>
          <Reveal>
            <SectionHeading
              title="Teach it from what you already have."
              subtitle="No training. No prompts."
              body="Add your pages and documents. The assistant works out the rest, and you stay in control of what it knows."
            />
          </Reveal>
          <Reveal delay={120} className="mt-12">
            <SourceStrip />
          </Reveal>
        </section>

        {/* Honesty */}
        <section className={section}>
          <Reveal>
            <SectionHeading
              title="Honest answers."
              subtitle="Even when it doesn't know."
              body="If your content doesn't cover a question, the assistant says so and shows your fallback message, such as your phone number. It doesn't guess."
            />
          </Reveal>
          <Reveal delay={120} className="mt-12">
            <FallbackDemo />
          </Reveal>
        </section>

        {/* Brand + conversations */}
        <section className={section}>
          <Reveal>
            <SectionHeading
              title="Looks like your brand."
              subtitle="Shows you what customers ask."
              body="Set the colour, welcome message and position. Then read real conversations to see what your site is missing."
            />
          </Reveal>
          <Reveal delay={120} className="mt-12">
            <CustomiseAndConversations />
          </Reveal>
        </section>

        {/* How it works + install */}
        <section id="how-it-works" className={section}>
          <Reveal>
            <SectionHeading title="Live on your site" subtitle="in three steps." />
          </Reveal>
          <ol className="mt-12 grid gap-8 sm:grid-cols-3">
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
          className="mx-auto mt-16 w-full max-w-5xl px-4 sm:mt-20 sm:px-6"
        >
          <div className="bg-dots border-border rounded-[22px] border p-3 sm:p-5">
            <div className="border-border bg-surface grid gap-8 rounded-xl border p-6 sm:p-10 md:grid-cols-[1fr_1.2fr] md:items-center">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  One snippet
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
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className={section}>
          <Reveal>
            <SectionHeading title="Questions" subtitle="before you start." />
          </Reveal>
          <Reveal delay={120} className="mt-12">
            <Faq />
          </Reveal>
        </section>

        {/* Final CTA */}
        <section className="mx-auto mt-28 flex w-full max-w-3xl flex-col items-center px-4 text-center sm:mt-40 sm:px-6">
          <Reveal>
            <SectionHeading
              title="Your customers have questions."
              subtitle="Answer them in minutes."
            />
          </Reveal>
          <Link href="/login" className={`${buttonVariants()} mt-8`}>
            Get started with Google
          </Link>
        </section>

        <section
          aria-label="Businesses like yours"
          className="mt-12 px-4 sm:mt-20 sm:px-6"
        >
          <Crowd
            bubbles={[
              { x: 15, text: "Do you deliver on Sundays?", raise: true, delay: 0 },
              { x: 38.5, text: "Can I change my booking date?", delay: 150 },
              { x: 61.5, text: "Is your menu PDF up to date?", raise: true, delay: 300 },
              { x: 86, text: "Thanks, that was quick.", delay: 450 },
            ]}
          />
        </section>
      </main>
      <SiteFooter className="mt-0" />
    </>
  );
}
