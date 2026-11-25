import type { Metadata } from "next";
import Link from "next/link";
import { Dot } from "@/components/brand/dot";
import { Crowd } from "@/components/marketing/crowd";
import { CtaNote } from "@/components/marketing/cta-note";
import { PixelSky } from "@/components/marketing/pixel-sky";
import { OrbitHero } from "@/components/marketing/orbit/orbit-hero";
import { FAQ_ITEMS, Faq } from "@/components/marketing/faq";
import {
  BentoCard,
  BentoGrid,
  BentoWide,
  SplitHeading,
} from "@/components/marketing/bento";
import {
  AnswerMock,
  BrandMock,
  ConversationsMock,
  FallbackAnswerMock,
  FallbackEditorMock,
  FilesMock,
  InboxMock,
  StatusMock,
  WebsiteMock,
  WrittenMock,
} from "@/components/marketing/feature-mocks";
import { Interlude } from "@/components/marketing/interlude";
import { UseCases } from "@/components/marketing/use-cases";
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

const section = "mx-auto mt-28 w-full max-w-6xl px-4 sm:mt-40 sm:px-6";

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
          className="mx-auto mt-16 w-full max-w-6xl px-4 sm:mt-24 sm:px-6"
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
            <SplitHeading
              eyebrow="01 · The problem"
              title="Stop answering"
              muted="the same questions."
              body="Opening hours, delivery, bookings, returns. Customers ask the same things every day, and someone on your team answers them one by one."
            />
          </Reveal>
          <BentoGrid>
            <Reveal>
              <BentoCard
                title="Your inbox today"
                body="The same questions, again and again, waiting for someone to reply."
              >
                <InboxMock />
              </BentoCard>
            </Reveal>
            <Reveal delay={100}>
              <BentoCard
                title="Your website answers instead"
                body="Visitors get an instant answer from your own content, at any hour."
              >
                <AnswerMock />
              </BentoCard>
            </Reveal>
          </BentoGrid>
        </section>

        {/* Knowledge */}
        <section className={section}>
          <Reveal>
            <SplitHeading
              eyebrow="02 · Knowledge"
              title="Teach it what"
              muted="you already know."
              body="Add your pages and documents. The assistant works out the rest, and you stay in control of what it knows."
            />
          </Reveal>
          <BentoGrid>
            <Reveal>
              <BentoCard
                title="Your website"
                body="Paste a page address. The assistant reads the text on it."
              >
                <WebsiteMock />
              </BentoCard>
            </Reveal>
            <Reveal delay={100}>
              <BentoCard
                title="PDF and text files"
                body="Upload menus, manuals and policies you already have."
              >
                <FilesMock />
              </BentoCard>
            </Reveal>
            <Reveal>
              <BentoCard
                title="Written answers"
                body="Add FAQs and facts in your own words, one at a time."
              >
                <WrittenMock />
              </BentoCard>
            </Reveal>
            <Reveal delay={100}>
              <BentoCard
                title="Clear status"
                body="Every source shows Pending, Processing, Completed or Failed, with a retry."
              >
                <StatusMock />
              </BentoCard>
            </Reveal>
          </BentoGrid>
        </section>

        <Interlude
          flip
          art={<Dot pose="thinking" className="w-40 shrink-0 sm:w-52" />}
          title={`${productConfig.name} reads it once.`}
          muted="Then you stop repeating yourself."
        />

        {/* Honesty */}
        <section className={section}>
          <Reveal>
            <SplitHeading
              eyebrow="03 · Trust"
              title="Honest answers."
              muted="Even when unsure."
              body="If your content doesn't cover a question, the assistant says so and shows your fallback message, such as your phone number. It doesn't guess, and every answer it does give shows its source."
            />
          </Reveal>
          <BentoGrid>
            <Reveal>
              <BentoCard
                title="When it doesn't know"
                body="It says so, instead of making something up."
              >
                <FallbackAnswerMock />
              </BentoCard>
            </Reveal>
            <Reveal delay={100}>
              <BentoCard
                title="You write the fallback"
                body="A phone number, an email, a booking link. Your words, shown every time."
              >
                <FallbackEditorMock />
              </BentoCard>
            </Reveal>
          </BentoGrid>
        </section>

        {/* Brand + conversations */}
        <section className={section}>
          <Reveal>
            <SplitHeading
              eyebrow="04 · Your widget"
              title="Looks like"
              muted="your brand."
              body="Set the colour, welcome message and position. Then read real conversations to see what your site is missing."
            />
          </Reveal>
          <BentoGrid>
            <Reveal>
              <BentoCard
                title="Make it match your brand"
                body="Pick a colour, write a welcome message and choose where it sits."
              >
                <BrandMock />
              </BentoCard>
            </Reveal>
            <Reveal delay={100}>
              <BentoCard
                title="See what customers ask"
                body="Read real conversations and find out what your site is missing."
              >
                <ConversationsMock />
              </BentoCard>
            </Reveal>
          </BentoGrid>
        </section>

        {/* Who it is for */}
        <section className={section}>
          <Reveal>
            <SplitHeading
              title="Made for your"
              muted="kind of business."
              body="Whatever customers keep asking you, teach it once. These are examples of what an assistant can answer."
            />
          </Reveal>
          <UseCases />
        </section>

        <Interlude />

        {/* How it works + install */}
        <section id="how-it-works" className={section}>
          <Reveal>
            <SplitHeading
              eyebrow="05 · Set up"
              title="Live on your site"
              muted="in three steps."
              body="Add your content, test it, and paste one snippet. That is the whole setup."
            />
          </Reveal>
          <Steps />
        </section>

        <section id="install" className="mx-auto mt-4 w-full max-w-6xl px-4 sm:px-6">
          <Reveal>
            <BentoWide
              title="One snippet"
              body="Works on any website. No framework needed, and it never touches your page's styles."
            >
              <SnippetWindow />
            </BentoWide>
          </Reveal>
          <div className="mt-10 flex flex-col items-center gap-3 text-center">
            <Link href="/login" className={buttonVariants()}>
              Build your assistant free
            </Link>
            <CtaNote />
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
        <section className="mx-auto mt-28 w-full max-w-6xl px-4 sm:mt-40 sm:px-6">
          <Reveal>
            <div className="relative overflow-hidden rounded-[28px] sm:rounded-[36px]">
              <PixelSky tone="day" columns={120} />
              <div className="relative flex flex-col items-center px-4 pt-28 pb-6 sm:pt-32 sm:pb-10">
                <div className="bg-surface flex w-full max-w-2xl flex-col items-center rounded-[24px] px-5 py-8 text-center sm:px-10 sm:py-10">
                  <Dot pose="wave" className="mb-5 w-24" />
                  <SectionHeading
                    title="Your customers have questions."
                    subtitle="Answer them in minutes."
                  />
                  <Link href="/login" className={`${buttonVariants()} mt-8`}>
                    Build your assistant free
                  </Link>
                  <CtaNote className="mt-3" />
                </div>
              </div>
            </div>
          </Reveal>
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
