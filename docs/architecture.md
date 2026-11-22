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

`public/illustrations/crowd.png` is the original artwork (white background). The site uses `crowd-floor.png`, the same drawing as transparent near-black ink cropped at the feet (the page draws the floor), so it sits on any background; dark mode inverts it with CSS. Regenerate with `node scripts/illustration-ink.mjs`. Speech bubbles are real HTML (`components/marketing/crowd.tsx`), not part of the image. The same script also converts `knowledge.png` into `knowledge-ink.png` (trimmed, 900 px wide), used in the empty Knowledge state.

## Phase 2: knowledge ingestion

**Flow.** A request validates input, checks workspace membership, writes a `knowledge_sources` row (`pending`) with the service role, and sends `source/ingest.requested` to Inngest. `jobs/ingest-source.ts` then runs as retryable steps: prepare, extract-and-chunk, embed (batches of 32), activate. `activate_document()` swaps the new version in atomically. Failures become `failed` with a customer-safe message. Transient errors (network, rate limits) retry up to 3 times; permanent ones (blocked URL, robots.txt, bad file) do not.

**Write model.** Users can only read source rows (RLS). All writes use the service-role client (`lib/supabase/admin.ts`) after `getAssistantOrThrow` proves membership, and every query is scoped by `workspace_id` and `assistant_id`. Chunk text and embeddings are not readable from the browser at all.

**Crawler safety** (`server/security/url-guard.ts`, `server/ingestion/crawler/safe-fetch.ts`):

- http(s) on ports 80/443 only; no credentials.
- Private, loopback, link-local, metadata, multicast and IPv4-mapped/NAT64/6to4 ranges are blocked.
- The destination IP is validated at connect time, which defeats DNS rebinding. Every redirect is re-validated (max 3).
- 3 MB cap before and after decompression, 15 s hard timeout, text content types only.
- `robots.txt` and `noindex` are respected. No scripts are executed.

**Uploads** (`server/security/file-validation.ts`): extension, MIME and file-signature checks; 8 MB limit; random storage key in a private bucket; re-validated from the stored bytes before parsing.

**Embeddings.** OpenAI `text-embedding-3-small`, 1536 dimensions, behind `EmbeddingProvider` (`server/ai/`). The model and dimension are stored on every chunk so a future model change can re-embed.

**Known limitations (deliberate for the MVP).**

- Websites: one page per source. Sitemap and multi-page crawling come next.
- PDFs: text only, no OCR. Scanned PDFs report a clear error.
- Uploads pass through the app server (8 MB). Before deploying to a platform with a smaller request limit (for example Vercel, 4.5 MB), switch to signed direct-to-storage uploads.
- Deleting a source cascades in the database synchronously rather than as a background job.
- Quotas: 50 sources per assistant plus Inngest concurrency limits. Token metering per workspace arrives in Phase 5 (tokens are already recorded on `ingestion_jobs`).
- Phase 3 retrieval must always filter by assistant and enable `hnsw.iterative_scan`, so the tenant filter does not reduce recall.
- `npm audit` reports 7 advisories, all transitive dependencies of `inngest` (an older nested `zod`, plus `glob` and `minimatch`). The only offered fix is a breaking downgrade, so they are tracked, not forced.

**Local run book.**

1. Run `supabase/migrations/0003_knowledge.sql` in the Supabase SQL editor, then `supabase/tests/rls_knowledge.sql`.
2. Put `OPENAI_API_KEY` in `.env.local` (server only).
3. `npm run dev`, and in a second terminal `npx inngest-cli@latest dev`. The Inngest UI is at http://localhost:8288 and finds the app at `/api/inngest`.
