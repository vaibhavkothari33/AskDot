"use client";

import { useActionState } from "react";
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
}

export function AssistantForm({ action, assistant, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const err = (k: string) => state.fieldErrors?.[k]?.[0];

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <Field id="name" label="Assistant name" error={err("name")}>
        <Input
          id="name"
          name="name"
          required
          maxLength={120}
          defaultValue={assistant?.name ?? ""}
          invalid={!!err("name")}
          aria-describedby={err("name") ? "name-error" : undefined}
        />
      </Field>
      <Field
        id="business_description"
        label="About your business"
        hint="Shown to the assistant as background. Keep it short and factual."
        error={err("business_description")}
      >
        <Textarea
          id="business_description"
          name="business_description"
          maxLength={4000}
          defaultValue={assistant?.business_description ?? ""}
          invalid={!!err("business_description")}
        />
      </Field>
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
      <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
        <Field
          id="language"
          label="Language"
          hint="Language code, e.g. en"
          error={err("language")}
        >
          <Input
            id="language"
            name="language"
            required
            maxLength={16}
            defaultValue={assistant?.language ?? "en"}
            invalid={!!err("language")}
          />
        </Field>
        <Field
          id="fallback_message"
          label="Fallback message"
          hint="Used when the assistant cannot find an answer."
          error={err("fallback_message")}
        >
          <Input
            id="fallback_message"
            name="fallback_message"
            required
            maxLength={1000}
            defaultValue={assistant?.fallback_message ?? DEFAULT_FALLBACK}
            invalid={!!err("fallback_message")}
          />
        </Field>
      </div>

      <div className="flex items-center gap-4" aria-live="polite">
        <Button type="submit" loading={pending}>
          {submitLabel}
        </Button>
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
