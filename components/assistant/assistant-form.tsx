"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/features/assistants/actions";
import { DEFAULT_FALLBACK } from "@/lib/validation/assistants";
import type { Assistant } from "@/types/assistant";

interface Props {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  assistant?: Assistant;
  submitLabel: string;
  /** Short form for creation: tone, language and fallback go behind "Advanced settings". */
  compact?: boolean;
  cancelHref?: string;
}

export function AssistantForm({
  action,
  assistant,
  submitLabel,
  compact,
  cancelHref,
}: Props) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const err = (k: string) => state.fieldErrors?.[k]?.[0];
  const advancedHasError = !!(
    err("instructions") ||
    err("language") ||
    err("fallback_message")
  );

  // Same inputs either way, so the compact form still submits every field.
  const advanced = (
    <div className="space-y-5">
      <Field
        id="instructions"
        label="Tone and behaviour"
        hint="Optional. For example: friendly, concise, never give legal advice."
        error={err("instructions")}
      >
        <Textarea
          id="instructions"
          name="instructions"
          maxLength={8000}
          defaultValue={assistant?.instructions ?? ""}
          invalid={!!err("instructions")}
        />
      </Field>
      <Field
        id="language"
        label="Language"
        hint="Language code, for example en"
        error={err("language")}
      >
        <Input
          id="language"
          name="language"
          required
          maxLength={16}
          className="sm:w-40"
          defaultValue={assistant?.language ?? "en"}
          invalid={!!err("language")}
        />
      </Field>
      <Field
        id="fallback_message"
        label="Fallback message"
        hint="Shown when the assistant can't find an answer in your content."
        error={err("fallback_message")}
      >
        <Textarea
          id="fallback_message"
          name="fallback_message"
          required
          maxLength={1000}
          className="min-h-20"
          defaultValue={assistant?.fallback_message ?? DEFAULT_FALLBACK}
          invalid={!!err("fallback_message")}
        />
      </Field>
    </div>
  );

  return (
    <form action={formAction} className="space-y-6" noValidate>
      <Field id="name" label="Assistant name" error={err("name")}>
        <Input
          id="name"
          name="name"
          required
          maxLength={120}
          placeholder="For example, Larkspur Bakery assistant"
          autoFocus={compact}
          defaultValue={assistant?.name ?? ""}
          invalid={!!err("name")}
          aria-describedby={err("name") ? "name-error" : undefined}
        />
      </Field>
      <Field
        id="business_description"
        label="About your business"
        hint="Optional. The assistant can answer questions from this text (up to 4,000 characters). For longer or detailed content, add it under Knowledge."
        error={err("business_description")}
      >
        <Textarea
          id="business_description"
          name="business_description"
          maxLength={4000}
          placeholder="For example, an independent bakery selling cakes, bread and coffee."
          defaultValue={assistant?.business_description ?? ""}
          invalid={!!err("business_description")}
        />
      </Field>

      {compact ? (
        <details
          className="group border-border rounded-xl border"
          open={advancedHasError || undefined}
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-3.5 [&::-webkit-details-marker]:hidden">
            <span>
              <span className="block text-sm font-medium">Advanced settings</span>
              <span className="text-muted-foreground block text-xs">
                Tone, language and fallback message. The defaults work well.
              </span>
            </span>
            <ChevronDown
              className="text-muted-foreground size-4 shrink-0 transition-transform group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <div className="border-border border-t px-4 py-5">{advanced}</div>
        </details>
      ) : (
        <div className="border-border border-t pt-6">{advanced}</div>
      )}

      <div className="flex flex-wrap items-center gap-3" aria-live="polite">
        <Button type="submit" loading={pending}>
          {submitLabel}
        </Button>
        {cancelHref && (
          <Link
            href={cancelHref}
            className="text-muted-foreground hover:text-foreground rounded-md px-2 py-2 text-sm transition-colors"
          >
            Cancel
          </Link>
        )}
        {state.saved && !pending && <span className="text-success text-sm">Saved</span>}
        {state.error && (
          <span role="alert" className="text-danger text-sm">
            {state.error}
          </span>
        )}
      </div>
    </form>
  );
}
