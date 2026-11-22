"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createWorkspaceAction } from "@/features/workspaces/actions";
import type { FormState } from "@/features/assistants/actions";

export function OnboardingForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(
    createWorkspaceAction,
    {},
  );
  return (
    <form action={action} className="space-y-5" noValidate>
      <Field id="name" label="Business name" error={state.fieldErrors?.name?.[0]}>
        <Input
          id="name"
          name="name"
          required
          maxLength={120}
          autoComplete="organization"
          invalid={!!state.fieldErrors?.name}
          aria-describedby={state.fieldErrors?.name ? "name-error" : undefined}
        />
      </Field>
      <Field
        id="website_url"
        label="Website (optional)"
        hint="e.g. example.com"
        error={state.fieldErrors?.website_url?.[0]}
      >
        <Input
          id="website_url"
          name="website_url"
          inputMode="url"
          autoComplete="url"
          invalid={!!state.fieldErrors?.website_url}
          aria-describedby={
            state.fieldErrors?.website_url ? "website_url-error" : undefined
          }
        />
      </Field>
      {state.error && (
        <p role="alert" className="text-danger text-sm">
          {state.error}
        </p>
      )}
      <Button type="submit" className="w-full" loading={pending}>
        Create workspace
      </Button>
    </form>
  );
}
