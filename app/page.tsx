import type { Metadata } from "next";
import Link from "next/link";
import { Crowd } from "@/components/marketing/crowd";
import { OrbitHero } from "@/components/marketing/orbit/orbit-hero";
import { FAQ_ITEMS, Faq } from "@/components/marketing/faq";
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
import { SnippetWindow } from "@/components/marketing/snippet-window";
import { Steps } from "@/components/marketing/steps";
import { TrustStrip } from "@/components/marketing/trust-strip";
import { WidgetPreview } from "@/components/marketing/widget-preview";
import { buttonVariants } from "@/components/ui/button";
import { productConfig } from "@/lib/config";
import { SEO, jsonLdScript, landingJsonLd } from "@/lib/seo";

const section = "mx-auto mt-24 w-full max-w-5xl px-4 sm:mt-32 sm:px-6";

export const metadata: Metadata = {
  title: { absolute: SEO.title },
  description: SEO.description,
  alternates: { canonical: "/" },
  openGraph: { title: SEO.title, description: SEO.description, url: "/" },
};

export default function Home() {
  const jsonLd = jsonLdScript(landingJsonLd(FAQ_ITEMS.map(({ q, a }) => ({ q, a }))));
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <SiteHeader />
      <main>
        <OrbitHero productName={productConfig.name} />

        <div className="mt-2 sm:mt-4">
          <Reveal>
            <TrustStrip />
          </Reveal>
        </div>

        <section
          id="preview"
          className="mx-auto mt-16 w-full max-w-5xl px-4 sm:mt-24 sm:px-6"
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
              eyebrow="01 · The problem"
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
              eyebrow="02 · Knowledge"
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
              eyebrow="03 · Trust"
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
              eyebrow="04 · Your widget"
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
            <SectionHeading
              eyebrow="05 · Set up"
              title="Live on your site"
              subtitle="in three steps."
            />
          </Reveal>
          <Steps />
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
              <SnippetWindow />
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className={section}>
          <Reveal>
            <SectionHeading
              eyebrow="06 · FAQ"
              title="Questions"
              subtitle="before you start."
            />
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
