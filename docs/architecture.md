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

## Theming

Tokens in `app/globals.css`. Light default; dark via `prefers-color-scheme`, overridable with `data-theme="light|dark"` on `<html>`.

## Conventions

- Validate input with Zod; errors via `AppError` / `toApiError`.
- Scripts: `npm run lint | typecheck | test | format:check | build`.
