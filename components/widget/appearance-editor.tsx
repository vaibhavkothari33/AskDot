"use client";

import { productConfig } from "@/lib/config";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { WidgetPreview } from "@/components/widget/widget-preview";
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

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
      <form onSubmit={save} className="space-y-6" noValidate>
        <Card className="space-y-5">
          <Field id="w-title" label="Title" hint="Shown at the top of the chat window.">
            <Input
              id="w-title"
              value={c.title}
              maxLength={60}
              onChange={(e) => set("title", e.target.value)}
            />
          </Field>

          <Field
            id="w-color"
            label="Accent colour"
            error={validColor ? undefined : "Use a colour like #3978F6"}
          >
            <div className="flex items-center gap-3">
              <input
                type="color"
                aria-label="Pick a colour"
                value={validColor ? c.accent_color : "#3978f6"}
                onChange={(e) => set("accent_color", e.target.value)}
                className="border-border size-12 shrink-0 cursor-pointer rounded-[10px] border bg-transparent p-1"
              />
              <Input
                id="w-color"
                value={c.accent_color}
                maxLength={7}
                invalid={!validColor}
                onChange={(e) => set("accent_color", e.target.value)}
                className="font-mono sm:w-40"
              />
            </div>
          </Field>

          <fieldset>
            <legend className="mb-2 block text-[13px] font-medium">Position</legend>
            <div className="flex gap-3">
              {(["right", "left"] as const).map((p) => (
                <label
                  key={p}
                  className="border-border has-[:checked]:border-primary has-[:checked]:bg-surface-muted flex cursor-pointer items-center gap-2 rounded-[10px] border px-4 py-2.5 text-sm"
                >
                  <input
                    type="radio"
                    name="position"
                    value={p}
                    checked={c.position === p}
                    onChange={() => set("position", p)}
                    className="accent-[var(--primary)]"
                  />
                  Bottom {p}
                </label>
              ))}
            </div>
          </fieldset>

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

          <fieldset>
            <legend className="mb-1 block text-[13px] font-medium">
              Suggested questions
            </legend>
            <p className="text-muted-foreground mb-2 text-xs">
              Up to three buttons shown before the first message. Leave blank to hide
              them.
            </p>
            <div className="space-y-2">
              {questions.map((q, i) => (
                <Input
                  key={i}
                  aria-label={`Suggested question ${i + 1}`}
                  value={q}
                  maxLength={100}
                  placeholder={i === 0 ? "For example, Do you deliver on Sundays?" : ""}
                  onChange={(e) => setQuestion(i, e.target.value)}
                />
              ))}
            </div>
          </fieldset>
        </Card>

        <div className="flex flex-wrap items-center gap-3" aria-live="polite">
          <Button type="submit" loading={saving} disabled={!validColor}>
            Save appearance
          </Button>
          {notice && <span className="text-success text-sm">{notice}</span>}
          {error && (
            <span role="alert" className="text-danger text-sm">
              {error}
            </span>
          )}
        </div>
      </form>

      <div className="lg:sticky lg:top-6 lg:self-start">
        <p className="text-muted-foreground mb-2 text-sm">
          Live preview (replies are sample text)
        </p>
        <WidgetPreview config={preview} />
      </div>
    </div>
  );
}
