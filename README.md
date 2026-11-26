# AI support assistant for any website

> Add an AI assistant to your website in minutes. No AI expertise required.

Businesses sign up, teach an assistant about their business, and paste **one line of code** on their website. Visitors then get instant, accurate answers from a chat window, with a source shown for every answer. When the assistant doesn't know, it says so and shows the owner's own fallback message instead of guessing.

The product is called Askdot. The name is set in one place (`NEXT_PUBLIC_PRODUCT_NAME`) and defaults to "Askdot".

## What it does

**For a business owner**

1. **Sign in with Google.** No passwords. An account is created on first sign-in.
2. **Create a workspace and an assistant.** Give it a name, a short description of the business, a tone, a language and a fallback message.
3. **Teach it.** Add what the assistant should know:
   - a web page address (it reads the text on the page),
   - PDF or text files,
   - written questions and answers.
     Every source shows its status (pending, processing, completed, failed), with clear errors and a retry button.
4. **Try it.** A preview chat answers from your knowledge and shows the sources it used.
5. **Make it yours.** Choose the title, colour, position, welcome message, placeholder and starter questions, with a live preview.
6. **Install it.** Add your website address, copy one snippet, paste it into your site.
7. **See what happens.** Read visitor conversations and track answers used against your plan.

**Portfolio shortcut.** Setting up an assistant about yourself? Press **Ask ChatGPT** or **Ask Claude**: the app opens with our prompt already in the chat box (press Enter if it has not sent). Paste the reply back, check it, and the assistant is created with its answers and welcome message.

**For a website visitor**

A small chat button appears in the corner of the page. They ask a question and the answer streams in, with source links. It works with a keyboard, on phones, and never interferes with the host page's styles.

### What makes it trustworthy

- **Answers only from the business's own content.** No outside knowledge, no invented prices, opening hours or contact details.
- **Honest fallback.** If the content doesn't contain the answer, the visitor sees the owner's fallback message, not a guess.
- **Strict tenant isolation.** One business can never see or retrieve another's data. This is enforced in the database (Row Level Security), in the code, and by tests.
- **Prompt-injection resistant.** Text from web pages, files and visitors is treated as data, never as instructions.
- **Cost controls.** Per-visitor and per-network rate limits, plus monthly and daily answer limits set by the plan (`lib/plans.ts`), protect against runaway AI spend.
- **Privacy-minded.** Visitors are identified only by a random id in their own browser. Visitor chats are deleted after 30 days.

## How it works

```
                                  background jobs (Inngest)
 website URL / PDF / TXT / FAQ ─►  extract text → clean → split into chunks
                                          │
                                          ▼  OpenAI embeddings
                               PostgreSQL + pgvector (Supabase)
                                          ▲
 visitor's question ─► search ONLY this assistant's chunks ─► answer with sources
        ▲                                                         │
        └──────────── widget.js (Shadow DOM, no React) ◄──────────┘
                         streams the reply
```

1. A knowledge source is queued. A background job reads it, splits it into small topic-sized chunks and turns each chunk into a vector with OpenAI's `text-embedding-3-small`.
2. When a question arrives, it is embedded the same way and the closest chunks **of that one assistant** are retrieved.
3. Those chunks go to the chat model (`gpt-4.1-mini`) as delimited sources, with strict rules to answer only from them. If it can't, the owner's fallback message is used.
4. The answer streams to the browser with numbered citations and source links.

## Tech stack

| Area                  | Choice                                                                                |
| --------------------- | ------------------------------------------------------------------------------------- |
| App and API           | Next.js 16 (App Router, Route Handlers), React 19, TypeScript (strict)                |
| Styling               | Tailwind CSS 4 with design tokens in `app/globals.css`, light and dark themes         |
| Database, auth, files | Supabase: PostgreSQL + pgvector, Google sign-in, private file storage                 |
| Background jobs       | Inngest                                                                               |
| AI                    | OpenAI (`text-embedding-3-small`, `gpt-4.1-mini`) behind provider adapters            |
| Widget                | Plain TypeScript bundled with esbuild into one small `widget.js` (about 6 KB gzipped) |
| Validation            | Zod                                                                                   |
| Tests                 | Vitest and Testing Library                                                            |

Everything is TypeScript in one repository. There is no separate backend or Python service.

## Quick start

You need Node.js 22, a free Supabase project, a Google OAuth client, and an OpenAI API key.

```bash
npm install
cp .env.example .env.local      # then fill in the values
npm run dev                     # http://localhost:3000
npx inngest-cli@latest dev      # in a second terminal: runs background jobs
```

The full step-by-step guide, including creating the Supabase project, the database setup, Google sign-in and troubleshooting, is in **[docs/local-setup.md](docs/local-setup.md)**.

## Project structure

```
app/                 pages and API routes (App Router)
  (auth)/ (dashboard)/ onboarding/   sign-in, workspace setup, the dashboard
  api/v1/            dashboard API, plus /public for the widget
  api/inngest/       endpoint the job runner calls
components/          UI building blocks (ui/, assistant/, knowledge/, chat/, widget/, marketing/)
features/            server actions
jobs/                background jobs: ingest sources, purge old chats and rate-limit records
lib/                 shared helpers: env, errors, limits, validation, domains, Supabase clients
server/              server-only code
  ai/                chat model, embeddings, prompts, retrieval (provider adapters)
  ingestion/         crawler, parsers, chunking
  repositories/      all database access (always scoped by workspace and assistant)
  services/          business logic
  security/          URL guard (SSRF), file validation, CORS
widget/src/          the embeddable chat widget (no React)
supabase/            SQL migrations and SQL isolation tests
scripts/             widget build, widget demo, illustration tool
tests/               automated tests
docs/                setup, deployment, architecture, security, pricing, SEO, chat evaluation
```

## Useful commands

| Command                       | What it does                                           |
| ----------------------------- | ------------------------------------------------------ |
| `npm run dev`                 | Start the app (also rebuilds `public/widget.js`)       |
| `npm run build` / `npm start` | Production build and server                            |
| `npm test`                    | Run all automated tests                                |
| `npm run lint`                | ESLint                                                 |
| `npm run typecheck`           | TypeScript check                                       |
| `npm run format:check`        | Prettier check (`npm run format` fixes)                |
| `npm run build:widget`        | Rebuild `public/widget.js`                             |
| `npm run widget:demo`         | Try the widget on a sample website, no database needed |

## Documentation

- [docs/local-setup.md](docs/local-setup.md): run it on your machine, step by step
- [docs/deploy.md](docs/deploy.md): put it on Vercel and connect Supabase, Google and Inngest
- [docs/seo.md](docs/seo.md): search and sharing setup
- [docs/architecture.md](docs/architecture.md): how each part is built and why, with known limitations
- [docs/pricing.md](docs/pricing.md): proposed plans and unit economics (USD)
- [docs/chat-evaluation.md](docs/chat-evaluation.md): how to check answer quality before launch
- [docs/security.md](docs/security.md): security review, findings and what is still open
- [CLAUDE.md](CLAUDE.md): the product brief and working rules for AI coding agents

## Plans and limits

There is no paid checkout yet. Every workspace is on Free until an admin changes its plan from `/admin`. Limits per plan are in `lib/plans.ts`; whatever the plan says, an account can have at most 2 assistants unless it belongs to an admin.

## Admin

`/admin` is open only to the verified Google emails in `ADMIN_EMAILS` (empty means nobody). It shows accounts and usage, changes plans and suspends or reinstates accounts.

## Database

Run the SQL files in `supabase/migrations` in order (`0001` to `0011`), then the checks in `supabase/tests`, which should print only `PASS` lines.

## Status

| Phase | Scope                                                                      | State       |
| ----- | -------------------------------------------------------------------------- | ----------- |
| 0     | Foundations, design system                                                 | Done        |
| 1     | Google sign-in, workspaces, assistants, dashboard                          | Done        |
| 2     | Knowledge ingestion (URL, PDF, TXT, FAQ) with background jobs              | Done        |
| 3     | Grounded AI chat with streaming and a preview                              | Done        |
| 4     | Embeddable widget, allowed websites, limits, install and appearance tabs   | Done        |
| 5     | Usage metering and plans, conversations, admin, security review, retention | Done        |
| 5     | Error monitoring and alerts, backup and restore test, pilot businesses     | Not started |

## Before launch

- [ ] Set `NEXT_PUBLIC_CONTACT_EMAIL` and redeploy. The privacy and terms pages show a placeholder without it.
- [ ] Fix large uploads: the app accepts files up to 8 MB, but Vercel rejects request bodies over 4.5 MB. Lower the limit or upload directly to storage.
- [ ] Run all migrations and `supabase/tests/rls*.sql` against the production database.
- [ ] Publish the Google OAuth consent screen, so people outside the test list can sign in.
- [ ] Run the [deployment checks](docs/deploy.md#5-check-it-worked) on the live site, including a website source reaching **Completed**.
- [ ] Run the manual checklist in [docs/chat-evaluation.md](docs/chat-evaluation.md) with the real model.
- [ ] Install the widget on an outside website and find that conversation in the dashboard.
- [ ] Set up error monitoring, and test restoring a database backup.
- [ ] Decide how to handle account deletion requests: there is no workspace deletion yet.

Known limits: one web page per website source, no OCR for scanned PDFs, and chat transcripts are not restored after a page reload.

The automated tests cover the logic around the model (retrieval scoping, prompt safety, fallbacks, limits, origin checks, the widget's behaviour). They do not call OpenAI, so answer quality still needs the manual checklist in `docs/chat-evaluation.md`.

## Security notes

- Secrets live only in server environment variables. Nothing secret is ever sent to the browser or into `widget.js`.
- Customer-submitted URLs are fetched with protection against reaching internal networks (private ranges, cloud metadata, DNS rebinding, redirects).
- Uploads are checked by extension, type and file signature, and stored privately under random names.
- The public widget API checks the browser `Origin` against the owner's allowed websites, but treats that as a hint, not authentication; rate limits and the daily cap are the real protection.

Report security problems privately to the project owner rather than opening a public issue.
