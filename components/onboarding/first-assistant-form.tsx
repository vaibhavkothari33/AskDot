"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createAssistantAction, type FormState } from "@/features/assistants/actions";
import { DEFAULT_FALLBACK } from "@/lib/validation/assistants";

/** Reuses the normal create action; the hidden fields carry the defaults. */
export function FirstAssistantForm({ defaultName }: { defaultName: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    createAssistantAction,
    {},
  );
  const err = (k: string) => state.fieldErrors?.[k]?.[0];

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="language" value="en" />
      <input type="hidden" name="fallback_message" value={DEFAULT_FALLBACK} />
      <input type="hidden" name="instructions" value="" />
      <Field id="name" label="Assistant name" error={err("name")}>
        <Input
          id="name"
          name="name"
          required
          maxLength={120}
          defaultValue={defaultName}
          invalid={!!err("name")}
          aria-describedby={err("name") ? "name-error" : undefined}
        />
      </Field>
      <Field
        id="business_description"
        label="What does your business do? (optional)"
        hint="A sentence or two is plenty."
        error={err("business_description")}
      >
        <Textarea
          id="business_description"
          name="business_description"
          maxLength={4000}
          invalid={!!err("business_description")}
        />
      </Field>
      {state.error && (
        <p role="alert" className="text-danger text-sm">
          {state.error}
        </p>
      )}
      <Button type="submit" className="h-12 w-full" loading={pending}>
        Create assistant
      </Button>
      <p className="text-center text-sm">
        <Link
          href="/dashboard/assistants"
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          Skip for now
        </Link>
      </p>
    </form>
  );
}
