# Architecture (Phase 0)

Source of truth for product rules: `CLAUDE.md`. This file records decisions as built.

## Stack

- Next.js 16.4.6 App Router (root `app/`, no `src/`), React 19, TypeScript strict, Tailwind 4 via `@tailwindcss/turbopack`.
- `next.config.ts` enables `cacheComponents` and `partialPrefetching`: request-time data (session, params) must sit behind `<Suspense>`.
- Backend: Supabase (Postgres + pgvector + RLS + Storage + Auth), wired in Phase 1.
- Alias: `@/*` -> repo root.

## Layout

- `app/`: routes. Route groups `(marketing)`, `(auth)`, `(dashboard)`; APIs under `app/api/v1`.
- `components/ui`: primitives (Button, Input, Textarea, Label, Card, Badge, EmptyState).
- `lib/`: client-safe helpers (`utils`, `config`, `errors`, `logger`, `env/client`). `lib/env/server` imports `server-only`.
- `server/`: server-only business logic, repositories, AI, ingestion. Every module importing secrets must `import "server-only"`.
- `jobs/`: background jobs (Inngest, Phase 2). `widget/`: standalone embed bundle (Phase 4).

## Auth and tenancy (Phase 1)

- Google OAuth only via Supabase. `/login` -> Google -> `/auth/callback` (code exchange) -> `/dashboard`.
- `proxy.ts` refreshes the session and gates routes using `getUser()` (JWT validated). Only `/dashboard`, `/onboarding` and `/api/v1` (except `/api/v1/public`) require a session; any other URL, including mistyped ones, gets the normal 404 page.
- Workspace is derived from the signed-in user's membership (`lib/auth/session.ts`), never from browser input.
- Data access: `server/repositories` (always take `workspaceId`) <- `server/services` <- route handlers (`/api/v1`) and server actions (`features/*/actions.ts`).
- Schema and RLS: `supabase/migrations/0001_workspaces_assistants.sql` (run manually in the SQL editor). Isolation check: `supabase/tests/rls.sql`.
- Workspace creation only through the `create_workspace()` RPC (no direct INSERT policy).

## Theming

Tokens in `app/globals.css`. Light default; dark via `prefers-color-scheme`, overridable with `data-theme="light|dark"` on `<html>`.

## Conventions

- Validate input with Zod; errors via `AppError` / `toApiError`.
- Scripts: `npm run lint | typecheck | test | format:check | build`.

## Illustration

`public/illustrations/crowd.png` is the original artwork (white background). The site uses `crowd-floor.png`, the same drawing as transparent near-black ink cropped at the feet (the page draws the floor), so it sits on any background; dark mode inverts it with CSS. Regenerate with `node scripts/illustration-ink.mjs`. Speech bubbles are real HTML (`components/marketing/crowd.tsx`), not part of the image.
