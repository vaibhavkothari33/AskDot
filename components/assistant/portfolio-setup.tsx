"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ClipboardPaste, Copy, ExternalLink, Lock } from "lucide-react";
import { Dot } from "@/components/brand/dot";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  PORTFOLIO_PROMPT,
  parsePortfolioReply,
  type PortfolioDraft,
} from "@/lib/portfolio-import";
import { DEFAULT_FALLBACK } from "@/lib/validation/assistants";

// `?q=` puts the prompt straight into the chat box. Whether it also sends is up to the app, so
// the click still copies the prompt in case it is lost (for example at a sign-in screen).
const QUERY = `?q=${encodeURIComponent(PORTFOLIO_PROMPT)}`;

const AI_APPS = [
  { name: "ChatGPT", href: `https://chatgpt.com/${QUERY}`, logo: "/logos/openai.svg" },
  { name: "Claude", href: `https://claude.ai/new${QUERY}`, logo: "/logos/claude.svg" },
];

/** Sends JSON to our own API and returns `data`, or throws the server's message. */
async function api<T>(url: string, method: "POST" | "PATCH", body: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as {
    data?: T;
    error?: { message?: string };
  } | null;
  if (!res.ok) throw new Error(json?.error?.message ?? "Something went wrong.");
  return json?.data as T;
}

function Step({
  n,
  title,
  hint,
  children,
}: {
  n: number;
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-border bg-surface rounded-[18px] border">
      <header className="border-border flex items-start gap-3 border-b px-5 py-4">
        <span
          className="bg-primary flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
          aria-hidden
        >
          {n}
        </span>
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="text-muted-foreground mt-0.5 text-sm">{hint}</p>
        </div>
      </header>
      <div className="space-y-4 p-5">{children}</div>
    </section>
  );
}

export function PortfolioSetup() {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [reply, setReply] = useState("");
  const [draft, setDraft] = useState<PortfolioDraft | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Set once the assistant exists but something after it failed. */
  const [partial, setPartial] = useState<{ id: string; problems: string[] } | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(PORTFOLIO_PROMPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setParseError("Couldn't copy. Select the prompt text and copy it by hand.");
    }
  }

  async function pasteFromClipboard() {
    try {
      read(await navigator.clipboard.readText());
    } catch {
      setParseError("Your browser blocked pasting. Click in the box and press Ctrl+V.");
    }
  }

  function read(text: string) {
    setReply(text);
    setParseError(null);
    if (!text.trim()) return setDraft(null);
    const result = parsePortfolioReply(text);
    if (result.ok) setDraft(result.draft);
    else {
      setDraft(null);
      setParseError(result.error);
    }
  }

  const set = <K extends keyof PortfolioDraft>(key: K, value: PortfolioDraft[K]) =>
    setDraft((d) => (d ? { ...d, [key]: value } : d));

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    if (!draft.assistant_name.trim()) return setError("Give your assistant a name.");
    setError(null);
    setBusy("Creating your assistant…");
    let id: string;
    try {
      id = (
        await api<{ id: string }>("/api/v1/assistants", "POST", {
          name: draft.assistant_name,
          business_description: draft.about,
          instructions: draft.tone,
          language: "en",
          fallback_message: draft.fallback_message.trim() || DEFAULT_FALLBACK,
        })
      ).id;
    } catch (err) {
      setBusy(null);
      return setError(err instanceof Error ? err.message : "Something went wrong.");
    }

    // the assistant exists now: keep going, and report anything that didn't save
    const problems: string[] = [];
    const attempt = async (what: string, run: () => Promise<unknown>) => {
      try {
        await run();
      } catch (err) {
        problems.push(`${what}: ${err instanceof Error ? err.message : "failed"}`);
      }
    };
    for (const [i, faq] of draft.faqs.entries()) {
      setBusy(`Adding answer ${i + 1} of ${draft.faqs.length}…`);
      await attempt(faq.question, () =>
        api(`/api/v1/assistants/${id}/sources`, "POST", { type: "faq", ...faq }),
      );
    }
    setBusy("Setting up the chat window…");
    await attempt("Chat window", () =>
      api(`/api/v1/assistants/${id}/widget`, "PATCH", {
        ...(draft.welcome_message ? { welcome_message: draft.welcome_message } : {}),
        title: draft.assistant_name.slice(0, 60),
        suggested_questions: draft.suggested_questions.filter((q) => q.trim()),
      }),
    );

    if (problems.length > 0) {
      setBusy(null);
      return setPartial({ id, problems });
    }
    router.push(`/dashboard/assistants/${id}`);
  }

  if (partial) {
    return (
      <div className="border-border bg-surface rounded-[18px] border p-5" role="status">
        <h2 className="text-base font-semibold">Your assistant was created</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          A few things didn&rsquo;t save. You can add them from the assistant.
        </p>
        <ul className="text-danger mt-3 list-disc pl-5 text-sm">
          {partial.problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <Link
          href={`/dashboard/assistants/${partial.id}`}
          className={buttonVariants({ className: "mt-4" })}
        >
          Open assistant
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="min-w-0 space-y-5">
        <Step
          n={1}
          title="Ask your AI"
          hint="One click opens the app with our prompt already filled in. Press Enter if it hasn't sent."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {AI_APPS.map((app) => (
              <a
                key={app.name}
                href={app.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => void copy()}
                className="border-border hover:border-primary/60 hover:bg-primary/5 group flex items-center gap-3 rounded-2xl border p-4 transition-colors"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={app.logo}
                  alt=""
                  width={28}
                  height={28}
                  // the OpenAI mark is black, so flip it on the dark theme
                  className={`size-7 ${app.name === "ChatGPT" ? "dark:invert" : ""}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">Ask {app.name}</span>
                  <span className="text-muted-foreground block text-xs">
                    Prompt filled in for you
                  </span>
                </span>
                <ExternalLink
                  className="text-muted-foreground group-hover:text-primary size-4"
                  aria-hidden
                />
              </a>
            ))}
          </div>
          <p className="text-muted-foreground text-sm" aria-live="polite">
            {copied
              ? "Prompt copied too, in case the chat opens empty."
              : "Using another app? Press Copy the prompt and paste it anywhere."}
          </p>
        </Step>

        <Step n={2} title="Paste the reply" hint="Bring back everything your AI sent.">
          <label className="sr-only" htmlFor="ai-reply">
            Reply from your AI
          </label>
          <Textarea
            id="ai-reply"
            value={reply}
            onChange={(e) => read(e.target.value)}
            placeholder="Paste the reply here"
            className="min-h-36 font-mono text-xs sm:text-xs"
            spellCheck={false}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" onClick={pasteFromClipboard}>
              <ClipboardPaste className="size-4" aria-hidden />
              Paste from clipboard
            </Button>
            <p role="status" className="min-w-0 text-sm">
              {parseError && <span className="text-danger">{parseError}</span>}
              {draft && <span className="text-success">Got it. Check it below.</span>}
            </p>
          </div>
        </Step>

        {draft ? (
          <form onSubmit={create} noValidate>
            <Step
              n={3}
              title="Check and create"
              hint="AI can get things wrong. Fix anything that isn't true: visitors will see it."
            >
              <Field id="p-name" label="Assistant name">
                <Input
                  id="p-name"
                  value={draft.assistant_name}
                  maxLength={120}
                  onChange={(e) => set("assistant_name", e.target.value)}
                />
              </Field>
              <Field id="p-about" label="About you">
                <Textarea
                  id="p-about"
                  value={draft.about}
                  maxLength={4000}
                  onChange={(e) => set("about", e.target.value)}
                />
              </Field>
              <Field id="p-tone" label="Tone and behaviour">
                <Textarea
                  id="p-tone"
                  value={draft.tone}
                  maxLength={8000}
                  className="min-h-20"
                  onChange={(e) => set("tone", e.target.value)}
                />
              </Field>
              <Field id="p-fallback" label="Fallback message">
                <Textarea
                  id="p-fallback"
                  value={draft.fallback_message}
                  maxLength={1000}
                  className="min-h-20"
                  onChange={(e) => set("fallback_message", e.target.value)}
                />
              </Field>
              <Field id="p-welcome" label="Welcome message">
                <Input
                  id="p-welcome"
                  value={draft.welcome_message}
                  maxLength={300}
                  onChange={(e) => set("welcome_message", e.target.value)}
                />
              </Field>

              {draft.faqs.map((faq, i) => (
                <div key={i} className="border-border space-y-2 rounded-xl border p-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[13px] font-medium">Answer {i + 1}</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        set(
                          "faqs",
                          draft.faqs.filter((_, j) => j !== i),
                        )
                      }
                    >
                      Remove
                    </Button>
                  </div>
                  <Input
                    aria-label={`Question ${i + 1}`}
                    value={faq.question}
                    maxLength={300}
                    onChange={(e) =>
                      set(
                        "faqs",
                        draft.faqs.map((f, j) =>
                          j === i ? { ...f, question: e.target.value } : f,
                        ),
                      )
                    }
                  />
                  <Textarea
                    aria-label={`Answer to question ${i + 1}`}
                    value={faq.answer}
                    maxLength={8000}
                    onChange={(e) =>
                      set(
                        "faqs",
                        draft.faqs.map((f, j) =>
                          j === i ? { ...f, answer: e.target.value } : f,
                        ),
                      )
                    }
                  />
                </div>
              ))}

              <div className="flex flex-wrap items-center gap-3" aria-live="polite">
                <Button type="submit" loading={!!busy}>
                  Create assistant
                </Button>
                {busy && <span className="text-muted-foreground text-sm">{busy}</span>}
                {error && (
                  <span role="alert" className="text-danger text-sm">
                    {error}
                  </span>
                )}
              </div>
            </Step>
          </form>
        ) : (
          <div className="border-border flex items-center gap-4 rounded-[18px] border-2 border-dashed p-5">
            <Dot pose="thinking" className="w-14 shrink-0" />
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <Lock className="text-muted-foreground size-3.5" aria-hidden />
                Step 3: check and create
              </p>
              <p className="text-muted-foreground mt-0.5 text-sm">
                Your assistant&rsquo;s details appear here once you paste the reply.
              </p>
            </div>
          </div>
        )}
      </div>

      <aside className="min-w-0 space-y-4 lg:sticky lg:top-6" aria-label="The prompt">
        <div className="overflow-hidden rounded-[18px] bg-[#141414] text-[#e8e6e0]">
          <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3">
            <span className="size-2.5 rounded-full bg-[#ff5f57]" aria-hidden />
            <span className="size-2.5 rounded-full bg-[#febc2e]" aria-hidden />
            <span className="size-2.5 rounded-full bg-[#28c840]" aria-hidden />
            <p className="ml-2 text-sm font-medium">The prompt</p>
          </div>
          <div className="relative">
            <pre
              tabIndex={0}
              aria-label="Prompt text"
              className="h-[clamp(16rem,calc(100svh-26rem),30rem)] [scrollbar-width:thin] [scrollbar-color:#444_transparent] overflow-auto px-4 pt-3 pb-10 text-xs leading-relaxed whitespace-pre-wrap text-[#bdbab2]"
            >
              {PORTFOLIO_PROMPT}
            </pre>
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#141414] to-transparent"
              aria-hidden
            />
          </div>
          <div className="border-t border-white/10 p-3">
            <Button className="w-full" onClick={() => void copy()}>
              {copied ? (
                <Check className="size-4" aria-hidden />
              ) : (
                <Copy className="size-4" aria-hidden />
              )}
              {copied ? "Copied" : "Copy the prompt"}
            </Button>
          </div>
        </div>
        <div className="border-border bg-surface rounded-[18px] border p-4">
          <p className="text-sm font-semibold">Good to know</p>
          <ul className="text-muted-foreground mt-2 list-disc space-y-1.5 pl-4 text-sm">
            <li>Share your resume in the same chat for better answers.</li>
            <li>Nothing is saved until you press Create.</li>
            <li>Visitors can see what you save, so leave out private details.</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
