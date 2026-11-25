import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";

export interface LegalSection {
  title: string;
  paragraphs?: React.ReactNode[];
  points?: React.ReactNode[];
}

/** The address people write to. Set NEXT_PUBLIC_CONTACT_EMAIL before launch. */
export function Contact() {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
  return email ? (
    <a href={`mailto:${email}`} className="underline underline-offset-2">
      {email}
    </a>
  ) : (
    <span>the contact address we will publish here before launch</span>
  );
}

/** Shared layout for the privacy policy and terms. */
export function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-4 pt-12 sm:px-6 sm:pt-20">
        <h1 className="text-[clamp(34px,5vw,56px)] leading-[1.02] font-semibold tracking-[-0.045em]">
          {title}
        </h1>
        <p className="text-muted-foreground mt-3 text-sm">Last updated {updated}</p>
        <p className="text-foreground/70 mt-6 text-lg">{intro}</p>
        {sections.map((s, i) => (
          <section key={s.title} className="mt-10">
            <h2 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">
              {i + 1}. {s.title}
            </h2>
            {s.points && (
              <ul className="text-foreground/80 mt-3 list-disc space-y-2 pl-5 leading-relaxed">
                {s.points.map((p, j) => (
                  <li key={j}>{p}</li>
                ))}
              </ul>
            )}
            {s.paragraphs?.map((p, j) => (
              <p key={j} className="text-foreground/80 mt-3 leading-relaxed">
                {p}
              </p>
            ))}
          </section>
        ))}
      </main>
      <SiteFooter />
    </>
  );
}
