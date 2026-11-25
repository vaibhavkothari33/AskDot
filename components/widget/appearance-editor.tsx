"use client";

import { productConfig } from "@/lib/config";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { WidgetPreview } from "@/components/widget/widget-preview";
import { cn } from "@/lib/utils";
import type { PublicWidgetConfig } from "@/lib/widget-types";

export interface EditableConfig {
  title: string;
  accent_color: string;
  position: "left" | "right";
  welcome_message: string;
  input_placeholder: string;
  suggested_questions: string[];
  show_branding: boolean;
}

const SWATCHES = [
  { name: "Blue", value: "#3978f6" },
  { name: "Green", value: "#1f8a5b" },
  { name: "Purple", value: "#7c4dd8" },
  { name: "Pink", value: "#d6457a" },
  { name: "Orange", value: "#ec8751" },
  { name: "Black", value: "#171717" },
];
const SAMPLE_QUESTIONS = [
  "For example, Do you deliver on Sundays?",
  "For example, How do I book?",
  "For example, What are your opening hours?",
];

async function message(res: Response) {
  const body = await res.json().catch(() => null);
  const details = body?.error?.details as Record<string, string[]> | undefined;
  return (
    (details && Object.values(details).flat()[0]) ||
    body?.error?.message ||
    "Something went wrong. Please try again."
  );
}

export function AppearanceEditor({
  assistantId,
  initial,
}: {
  assistantId: string;
  initial: EditableConfig;
}) {
  const router = useRouter();
  const [c, setC] = useState<EditableConfig>(initial);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));

  const set = <K extends keyof EditableConfig>(key: K, value: EditableConfig[K]) => {
    setC((prev) => ({ ...prev, [key]: value }));
    setNotice(null);
  };
  const validColor = /^#[0-9a-fA-F]{6}$/.test(c.accent_color);

  // what visitors will see, mapped from the editable fields
  const preview: PublicWidgetConfig = {
    available: true,
    title: c.title.trim() || "Chat with us",
    accentColor: validColor ? c.accent_color : "#3978f6",
    position: c.position,
    welcomeMessage: c.welcome_message.trim() || "Hi! Ask me anything.",
    placeholder: c.input_placeholder.trim() || "Type your question…",
    suggestedQuestions: c.suggested_questions.map((q) => q.trim()).filter(Boolean),
    poweredBy: c.show_branding ? { name: productConfig.name, url: "/" } : null,
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/assistants/${assistantId}/widget`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: c.title,
          accent_color: c.accent_color,
          position: c.position,
          welcome_message: c.welcome_message,
          input_placeholder: c.input_placeholder,
          suggested_questions: c.suggested_questions.map((q) => q.trim()).filter(Boolean),
        }),
      });
      if (!res.ok) return setError(await message(res));
      setSaved(JSON.stringify(c));
      setNotice("Saved. Visitors see the change within a minute.");
      router.refresh();
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  const questions = [0, 1, 2].map((i) => c.suggested_questions[i] ?? "");
  const setQuestion = (i: number, v: string) => {
    const next = [...questions];
    next[i] = v;
    set("suggested_questions", next);
  };

  const dirty = JSON.stringify(c) !== saved;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
      <form onSubmit={save} className="min-w-0 space-y-6" noValidate>
        <Group title="Look" hint="Colour and where the chat button sits.">
          <Field
            id="w-color"
            label="Accent colour"
            error={validColor ? undefined : "Use a colour like #3978F6"}
          >
            <div className="flex flex-wrap items-center gap-2">
              {SWATCHES.map(({ name, value }) => {
                const on = c.accent_color.toLowerCase() === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-label={name}
                    aria-pressed={on}
                    title={name}
                    onClick={() => set("accent_color", value)}
                    style={{ background: value }}
                    className={cn(
                      "focus-visible:outline-ring flex size-9 items-center justify-center rounded-full text-white transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2",
                      on && "ring-foreground ring-offset-surface ring-2 ring-offset-2",
                    )}
                  >
                    {on && <Check className="size-4" aria-hidden />}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <input
                type="color"
                aria-label="Pick any colour"
                value={validColor ? c.accent_color : "#3978f6"}
                onChange={(e) => set("accent_color", e.target.value)}
                className="border-border bg-surface size-12 shrink-0 cursor-pointer rounded-[10px] border p-1"
              />
              <Input
                id="w-color"
                value={c.accent_color}
                maxLength={7}
                invalid={!validColor}
                onChange={(e) => set("accent_color", e.target.value)}
                className="w-32 font-mono"
              />
              <span className="text-muted-foreground text-xs">or your own</span>
            </div>
          </Field>

          <fieldset>
            <legend className="mb-2 block text-[13px] font-medium">Position</legend>
            <div className="grid max-w-sm grid-cols-2 gap-3">
              {(["left", "right"] as const).map((p) => (
                <label
                  key={p}
                  className="border-border has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:outline-ring cursor-pointer rounded-xl border p-2 transition-colors has-[:focus-visible]:outline-2"
                >
                  <input
                    type="radio"
                    name="position"
                    value={p}
                    checked={c.position === p}
                    onChange={() => set("position", p)}
                    className="sr-only"
                  />
                  <span
                    className="bg-surface-muted relative block h-16 rounded-lg"
                    aria-hidden
                  >
                    <span
                      className={cn(
                        "absolute bottom-2 size-4 rounded-full",
                        p === "left" ? "left-2" : "right-2",
                      )}
                      style={{ background: preview.accentColor }}
                    />
                  </span>
                  <span className="mt-2 block text-center text-sm font-medium">
                    Bottom {p}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </Group>

        <Group title="Words" hint="What visitors read before they type anything.">
          <Field id="w-title" label="Title" hint="Shown at the top of the chat window.">
            <Input
              id="w-title"
              value={c.title}
              maxLength={60}
              onChange={(e) => set("title", e.target.value)}
            />
          </Field>
          <Field
            id="w-welcome"
            label="Welcome message"
            hint="The first thing visitors see when they open the chat."
          >
            <Textarea
              id="w-welcome"
              value={c.welcome_message}
              maxLength={300}
              className="min-h-20"
              onChange={(e) => set("welcome_message", e.target.value)}
            />
          </Field>
          <Field id="w-placeholder" label="Input placeholder">
            <Input
              id="w-placeholder"
              value={c.input_placeholder}
              maxLength={80}
              onChange={(e) => set("input_placeholder", e.target.value)}
            />
          </Field>
        </Group>

        <Group
          title="Suggested questions"
          hint="Up to three buttons shown before the first message. Leave blank to hide them."
        >
          <div className="space-y-2">
            {questions.map((q, i) => (
              <Input
                key={i}
                aria-label={`Suggested question ${i + 1}`}
                value={q}
                maxLength={100}
                placeholder={SAMPLE_QUESTIONS[i]}
                onChange={(e) => setQuestion(i, e.target.value)}
              />
            ))}
          </div>
        </Group>

        <div
          className="border-border bg-surface sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3 shadow-lg"
          aria-live="polite"
        >
          <p className="min-w-0 pl-2 text-sm">
            {error ? (
              <span role="alert" className="text-danger">
                {error}
              </span>
            ) : notice ? (
              <span className="text-success">{notice}</span>
            ) : (
              <span className="text-muted-foreground">
                {dirty ? "You have unsaved changes." : "Everything is saved."}
              </span>
            )}
          </p>
          <Button type="submit" loading={saving} disabled={!validColor}>
            Save appearance
          </Button>
        </div>
      </form>

      <div className="min-w-0 lg:sticky lg:top-6 lg:self-start">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <p className="text-sm font-medium">Live preview</p>
          <p className="text-muted-foreground text-xs">Replies are sample text</p>
        </div>
        <WidgetPreview config={preview} />
      </div>
    </div>
  );
}

function Group({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-border bg-surface rounded-[18px] border">
      <header className="border-border border-b px-5 py-4">
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-muted-foreground mt-0.5 text-sm">{hint}</p>
      </header>
      <div className="space-y-5 p-5">{children}</div>
    </section>
  );
}
