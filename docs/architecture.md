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

## Phase 3: AI chat

**Flow** (`server/services/chat.ts`). `POST /api/v1/assistants/:id/chat` validates input, rate-limits, checks membership, creates or continues a conversation and records the customer's message (`prepareChat`). Anything that can fail with a normal HTTP error happens before streaming starts. Then `runChat` streams Server-Sent Events: `meta`, `delta`, `done` or `error`.

1. **Retrieve.** The question (plus the previous question for short follow-ups) is embedded and searched with `match_chunks`, which filters by workspace AND assistant, live chunks only, sources not paused. The retriever re-checks every returned row's scope and drops mismatches.
2. **Gate.** Chunks below `LIMITS.chat.minSimilarity` (0.30) are treated as unrelated. If none remain, the owner's fallback message is returned **without calling the model**.
3. **Prompt** (`server/ai/prompts`). The system message holds only trusted text (the owner's settings and the rules). Retrieved text and the customer's message go in the user turn as delimited, neutralised data, so injected instructions never reach the system role. The model replies with `[[NO_ANSWER]]` when the sources do not contain the answer; a streaming gate swaps that for the owner's fallback.
4. **Generate** through the `ChatModel` adapter (OpenAI `gpt-4.1-mini`, streaming). One retry on transient connection failures, none after streaming starts. Client disconnects abort the provider request.
5. **Persist.** Every assistant message stores model, tokens, latency, estimated cost, the sources shown, a retrieval trace (chunk ids and similarities) and whether the fallback was used. Failures are stored too, with a safe error code.

**Safety properties, each covered by tests** (`tests/chat-*.test.ts`): retrieved text never appears in the system message; fake `<source>`/`<question>` blocks and a fake no-answer marker are defanged; other tenants' content never reaches the model; foreign assistants and conversations are refused; duplicate message ids are rejected; provider errors become safe messages (no keys, provider text or config details); logs contain only status and error codes.

**Rendering.** Replies are plain text (the model is told not to use markdown). The UI renders them as text, turns `[n]` into badges, and only links `http(s)` source URLs, so reply content can never inject markup.

**Evaluation.** See `docs/chat-evaluation.md`.

**Tuning knobs** (all in `lib/limits.ts`): similarity threshold, top-k, context budget, history length, output tokens, rate limit, pricing used for cost estimates.

**Known limitations.**

- The rate limiter is in memory (one instance). The public widget (Phase 4) needs a shared store.
- A failed turn leaves the customer's message stored without a reply, and "Try again" sends it as a new message. The model therefore sees the question twice in that rare case. Harmless, but worth cleaning up when conversation history is reviewed in Phase 5.
- No conversation list UI yet (the API exists: `GET /api/v1/conversations`); that is Phase 5.
- The similarity threshold is a starting value. Tune it using the stored retrieval traces.

**Local run book.** Run `supabase/migrations/0004_chat.sql`, then `supabase/tests/rls_chat.sql` (expect five `PASS` notices). No new environment variables.

## Phase 4: embeddable widget

**What visitors get.** One tag: `<script src="https://APP/widget.js" data-bot-id="bot_..." async></script>`. The script is a small bundle (about 6 KB gzipped) built from `widget/src` (plain TypeScript, no React, no dependencies) by `scripts/build-widget.mjs`. It runs automatically before `npm run dev` and `npm run build` and writes `public/widget.js` (git-ignored). It draws inside a **closed Shadow DOM**, so the host page's CSS cannot affect it and it cannot affect the page. It is served by the app itself; set `NEXT_PUBLIC_WIDGET_URL` later to move it to a CDN.

**Public API** (`/api/v1/public`, no login; skipped by the auth proxy):

- `GET /bots/:publicId/config`: public settings only. Cached for 30 seconds, so changes show within about a minute.
- `POST /bots/:publicId/conversations`: starts a visitor chat.
- `POST /conversations/:id/messages`: streams an answer through the same grounded pipeline as the dashboard preview.

**Checks on every public request** (`server/services/public-widget.ts`, in this order): the conversation exists and belongs to this visitor (constant-time comparison; unknown and foreign conversations get the same 404), the browser `Origin` is on the assistant's allowed list, the assistant is published, then the limits below.

**Allowed websites** (`lib/domains.ts`). An owner must add at least one domain before the widget works. `example.com` also covers its subdomains, but never look-alikes (`evilexample.com`, `example.com.evil.com`, `example.com@evil.com`). `localhost` is allowed only when running in development. `Origin` is not authentication (non-browser clients can send anything), so the limits are the real protection. CORS headers are only ever sent for an approved origin, as that exact origin, never `*`.

**Limits** (`lib/limits.ts`, counted in Postgres by the atomic `check_rate_limit` function, so they hold across servers):

- per visitor: 10 per minute and 40 per day
- per network address: 60 per hour (stored only as a keyed hash)
- per assistant: 100 messages per day in total; when spent, visitors get the owner's fallback message and the dashboard shows usage
- messages up to 2,000 characters; request bodies up to 16 KB

**Privacy.** The visitor id is a random UUID kept in the visitor's own browser. No cookies are sent (`credentials: "omit"`). Visitor chats are deleted after 30 days by a daily Inngest job, and old rate-limit rows hourly (`jobs/purge-widget-data.ts`).

**Rendering safety.** Replies are rendered only through text nodes: no HTML is ever parsed. A web address in a reply is clickable only if its domain matches one of that answer's sources. The accent colour must be `#rrggbb` (anything else is ignored), and source links must be http(s).

**Dashboard.** Install tab (allowed websites, snippet, readiness, today's usage) and Appearance tab (title, colour, position, welcome message, placeholder, up to three starter questions, with a live preview that runs the real widget code). The setup checklist's last step is now real.

**Trying it.** `npm run widget:demo` starts a sample website on port 4001 and a mock of the widget API on port 4002 (so the browser treats them as different websites). `DEMO_REAL_URL=http://localhost:3000 DEMO_BOT_ID=bot_... node scripts/widget-demo.mjs` points the sample website at the real app instead.

**Known limitations.**

- Fixed-window limits are slightly bursty at window edges.
- The client address comes from `x-forwarded-for`. That is correct behind Vercel or a similar proxy and wrong where no trusted proxy sets it.
- The daily cap (100) is one fixed value; plan-based caps come with metering in Phase 5 (see `docs/pricing.md`).
- Conversations are not restored after a page reload (the visitor id persists, the transcript does not).
- Visitor chats do not yet appear in a dashboard list (the data is stored; that is Phase 5).

**Local run book.** Run `supabase/migrations/0006_widget.sql`, then `supabase/tests/rls_widget.sql` (expect four `PASS` notices). Publish an assistant, then open its **Install** tab. In development a page on localhost works without adding a domain.

## Phase 5, slice 1: usage metering and the conversations dashboard

**Metering.** `usage_events` (migration `0007_usage.sql`) holds one row per assistant reply: tokens, estimated cost, whether a model was called, whether the fallback was used. It stores no message text and has no foreign key to conversations or assistants, so purging old visitor chats or deleting an assistant does not erase what was already used this period. It is written from `runChat` (both the dashboard preview and the public widget), and a metering failure is logged but never breaks a chat. Only a completed answer that called the model has `counted = true`; greetings, "nothing found" fallbacks and failures do not count against a plan (see `docs/pricing.md`).

**Reads.** `workspace_usage_daily` is a SECURITY INVOKER SQL function, so Row Level Security limits it to the caller's workspace. `GET /api/v1/analytics/overview?days=30` and the Usage page use it. Days are UTC.

**Conversations.** `/dashboard/conversations` lists chats for the workspace (filter by assistant, paginated); the detail page shows the transcript as plain text, with sources and a "used fallback" marker. Reads go through the user-scoped client, so RLS applies as well as the workspace filter.

**Run book.** Run `supabase/migrations/0007_usage.sql`, then `supabase/tests/rls_usage.sql` (expect three `PASS` notices).

**Not yet done in Phase 5.** Plan limits and enforcement (subscriptions table, monthly and daily caps by plan), the 80% and 100% banners, a retention job for old conversations of paid plans, the security review, error monitoring, and backup checks. Usage before migration 0007 was applied is not backfilled.

## Phase 5, slice 2: plans and limits (no payments yet)

**Plans** live in `lib/plans.ts` (numbers from `docs/pricing.md`; change them there). A workspace's plan comes from `subscriptions` (migration `0008_subscriptions.sql`): no row, or a row that is not `active`/`trialing`, or one past its period end, is **Free**. Unknown plan names also resolve to Free, never to a paid plan. Members can read their own row but not the provider id columns; only the server (or you, in the SQL editor) can write it.

**What is enforced, and where.**

| Limit                                                     | Where                                                                                                                                                                                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Answers per month                                         | `runChat`, before search and the model. Over the limit, the owner's fallback message is shown, nothing is counted, and the reply is stored with `error_code = plan_limit`. Greetings still work. |
| Answers per assistant per day                             | public widget path (`dailyCapFor`), using the plan's number                                                                                                                                      |
| Assistants, sources per assistant, websites per assistant | the services that create them, with a "your plan allows N" message                                                                                                                               |

The billing period is the UTC calendar month on Free and the subscription period on paid plans. The Usage page shows the plan, a progress bar and the 80% and 100% banners (Assistants page too).

**Behaviour to know.**

- The monthly check is a soft limit: a burst of simultaneous messages can overshoot by a few answers. The daily cap and rate limits still bound cost.
- If the plan cannot be read, chat keeps working (and is logged); the widget daily cap falls back to the Free number, never to unlimited.
- Everyone is on Free until a row exists, so local testing is capped at 150 answers a month and 20 a day per assistant. To give yourself or a pilot customer more, run in the SQL editor:

```sql
insert into public.subscriptions (workspace_id, plan, status)
values ('<workspace uuid>', 'starter', 'active')
on conflict (workspace_id) do update set plan = excluded.plan, status = excluded.status;
```

**Run book.** Run `supabase/migrations/0008_subscriptions.sql`, then `supabase/tests/rls_subscriptions.sql` (expect four `PASS` notices).

**Not done.** Checkout and upgrade buttons (the banner says paid plans are coming), removing the "Powered by" line on Growth and Scale, 90-day history on those plans (retention is still 30 days for all), annual billing.

## Phase 5, slice 3: security hardening and the admin page

The full review, findings and checklist are in `docs/security.md`. Code changes: assistants are written only by the server (migration `0009`), one workspace per user, new limits on widget settings loads, new chats and source creation/retry, a same-origin guard on dashboard writes and sign-out, streaming body-size limits, baseline security headers, `CLIENT_IP_HEADER` for trustworthy per-address limits, and a startup check for the Inngest keys in production.

**Admin page** (`/admin`, migration `0010_admin.sql`). Access: a verified Google email listed in `ADMIN_EMAILS`. It shows platform totals and every workspace (owner email, plan, assistants, sources, answers this month, AI cost) and lets an admin set a workspace's plan, which replaces the SQL snippet in the plans section above. The cross-tenant SQL functions are service-role only.

**Run book.** Run `0009_security_hardening.sql` and `0010_admin.sql`, then `supabase/tests/rls_hardening.sql` and `rls_admin.sql`. Re-run `rls.sql` (it was updated for the revoked privileges). Add `ADMIN_EMAILS=you@example.com` to `.env.local` and restart.

## Landing hero: the knowledge orbit

`components/marketing/orbit/`. The landing page opens with twelve CSS-3D hardcover "books", one per sample knowledge source of an invented bakery (pages, PDFs, FAQs, notes). They orbit the headline, tilt with the cursor, can be dragged and thrown, open into a detail view, filter by search and type, and rearrange into a grid. Visitors can add sources to "My assistant". It is a demonstration of the product's idea, and the page below it is unchanged.

- `engine.ts`: pure maths with no DOM (springs, an evenly spaced rounded-rectangle ring, the target pose of every book for each layout). Covered by `tests/orbit-engine.test.ts`.
- `items.ts`: the sample data. `book-faces.tsx` and `orbit.css`: the book, drawn in CSS with no images. `orbit-hero.tsx`: the client component with the animation loop.
- Styling is a plain `orbit.css` with `orbit-` prefixed names (`styles.ts` maps them), because the project's Turbopack rule for `*.css` does not support CSS Modules.

**Behaviour that matters.**

- The copy sits above the books and books crossing the top or bottom middle rise or sink out of view, so the headline and buttons are never covered. In the grid layout the secondary copy folds away.
- There is one navigation bar (the site header). Search is part of the copy; the Orbit/Grid switch sits alone in a bottom corner. An earlier "My assistant" shelf, type filter chips and a sources counter were removed to keep the hero clean.
- The orbit keeps books out of the copy block: its size is measured from the page and passed to the layout (`avoid`), which slides any book outline out of that rectangle. Tests rotate the ring through a full turn and check there is never an overlap. Phones skip this (books hug the edges, copy is drawn above).
- Headline animation (`assemble-headline.tsx`, from the Tidewell scroll-story brief): seven pixel icons pop in, then the letters wipe in one by one while the icons are consumed from the left, each squashing into an ink stroke. Letters and icons are one centred group, so the line glides as it grows. The subline then fades in word by word, and the search and buttons rise in. Reduced motion, and no-JavaScript visitors, see the finished text at once.
- Scrolling is never hijacked. Vertical swipes on empty space scroll the page; only a book captures touch. Dragging empty space turns the ring.
- Reduced motion: no drift, bobbing, cursor tilt or intro; layouts jump rather than spring. The loop pauses when the hero is off screen or the tab is hidden.
- Accessibility: every book is a real button (Enter opens it), the detail view moves focus to its close button, Escape and the arrow keys work, and the search is a labelled combobox.
- Limits: the hero is a demonstration with fixed sample data. It does not call the backend.

## Landing page: who it is for, and the interlude

`components/marketing/use-cases.tsx` shows three illustrative examples (restaurant, clinic, online shop), each with a pixel sky drawn in SVG, a list of sample answers and a status line. `interlude.tsx` is one pixel drawing with one sentence. The pixel art and its palette live in `components/ui/pixel-art.tsx`, shared with the headline animation. The page lists no third-party platforms or integrations, because none has been tested or built.

## Install guide (`/docs`)

`lib/install-guide.ts` holds the instructions once; the `/docs` page, the "Copy for agent" button and `/docs/install.md` (plain Markdown for agents) are all built from it. A pasted bot ID is used only if it has the real `bot_` format, so nothing else can be written into code people copy. The behaviour it describes comes from `widget/src/boot.ts`; change both together. Site builders are described generically and have not been tested. Logo files for Claude and Codex are in `public/logos/` (see the note there about trademarks).

## Mascot, public pages and the preview demo

**Dot** is defined once in `lib/dot.ts` as pixel rows; the site, `app/icon.svg`, the home-screen and share images and the widget launcher are drawn from it (a test checks the favicon file matches). **Public pages** carry `data-light-only` and stay light even if the dashboard theme is dark. **`/privacy` and `/terms`** describe what the code does today; they are not legal advice, need a lawyer's review and need `NEXT_PUBLIC_CONTACT_EMAIL`. The landing preview is a looping scripted demo that runs only while visible and not for reduced motion. Deleting an assistant now also removes its uploaded files from storage.
