# Run it locally

Step-by-step setup on your own machine. Allow about 30 minutes the first time, most of it spent creating accounts.

## What you need

| Thing                                                                 | Why                                    | Cost                                    |
| --------------------------------------------------------------------- | -------------------------------------- | --------------------------------------- |
| Node.js 22 or newer, and npm                                          | Runs the app                           | Free                                    |
| A [Supabase](https://supabase.com) project                            | Database, Google sign-in, file storage | Free tier is enough                     |
| A Google Cloud OAuth client                                           | "Sign in with Google"                  | Free                                    |
| An [OpenAI](https://platform.openai.com) API key with a little credit | Embeddings and answers                 | Pay as you go (a few cents for testing) |

Inngest (background jobs) needs no account locally.

## 1. Install

```bash
git clone <your repository url>
cd chatbot
npm install
cp .env.example .env.local
```

On Windows PowerShell use `Copy-Item .env.example .env.local`.

You will fill in `.env.local` as you go. **Never commit it.** It is already git-ignored.

## 2. Create the Supabase project

1. In Supabase, create a new project. Save the database password somewhere safe.
2. Open **Project Settings, API** and copy:
   - **Project URL** into `NEXT_PUBLIC_SUPABASE_URL`. Use only the base address, like `https://abcd1234.supabase.co`, with nothing after `.co`.
   - **Publishable (anon) key** into `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - **Secret (service_role) key** into `SUPABASE_SERVICE_ROLE_KEY`. This key is powerful. It stays on the server and must never be shared.

## 3. Create the database

Open **SQL Editor** in Supabase. Run each file from `supabase/migrations/` **in this order**, pasting its whole contents and pressing Run:

1. `0001_workspaces_assistants.sql`
2. `0002_table_grants.sql`
3. `0003_knowledge.sql`: also enables pgvector and creates the private uploads bucket
4. `0004_chat.sql`
5. `0005_fix_match_chunks_search_path.sql`
6. `0006_widget.sql`

Each should finish with "Success". If one fails, stop and read the message before running the next.

**Check isolation (recommended).** Run the files in `supabase/tests/` (`rls.sql`, `rls_knowledge.sql`, `rls_chat.sql`, `rls_widget.sql`) the same way. Each prints `PASS` lines. Anything else means tenant isolation is broken, so do not continue until it is fixed.

## 4. Turn on Google sign-in

1. In [Google Cloud Console](https://console.cloud.google.com), create a project (or reuse one), then **APIs & Services, OAuth consent screen**. Choose External and fill in the basics.
2. **Credentials, Create credentials, OAuth client ID**, type **Web application**.
3. Under **Authorized redirect URIs** add the callback shown in Supabase at **Authentication, Providers, Google**. It looks like `https://<project-ref>.supabase.co/auth/v1/callback`.
4. Copy the **Client ID** and **Client secret** into that same Supabase Google provider page, and switch it **on**.
5. In Supabase **Authentication, URL Configuration**:
   - Site URL: `http://localhost:3000`
   - Redirect URLs: add `http://localhost:3000/**`
6. Leave the **Email** provider **off**. The product is Google-only by design.

## 5. Add your OpenAI key

Put it in `.env.local`:

```
OPENAI_API_KEY=sk-...
```

Make sure your OpenAI account has credit. With no credit, ingestion fails with "The AI service is busy" because OpenAI answers 429 `insufficient_quota`.

## 6. Start everything

Use **two terminals** in the project folder.

**Terminal 1: the app**

```bash
npm run dev
```

Open http://localhost:3000. This also builds the widget script (`public/widget.js`).

**Terminal 2: background jobs**

```bash
npx inngest-cli@latest dev
```

Open http://localhost:8288. It should find the app and list the `ingest-source` function. Without this terminal, sources stay "pending" forever, because nothing processes them.

## 7. Try the full journey

1. Click **Sign in with Google**, then create your workspace.
2. Create an assistant.
3. On **Knowledge**, add a website address, a small PDF or TXT file, and a FAQ. Wait until each shows **Completed**.
4. Open **Settings** and fill in **About your business**. This helps the assistant answer basic questions.
5. Open **Preview** and ask a question. You should see a streamed answer with a source.
6. Open **Appearance** and change the colour, title and welcome message.
7. **Publish** the assistant (the widget only works for published assistants).
8. Open **Install**. Copy the snippet.

## 8. Test the widget on a "customer website"

The app allows pages served from `localhost` automatically while developing, so no domain needs adding.

Copy the public ID from the Install tab (it looks like `bot_3f9a1c27d4e85b6a0c12`), then in a **third terminal**:

PowerShell:

```powershell
$env:DEMO_REAL_URL = "http://localhost:3000"
$env:DEMO_BOT_ID = "bot_3f9a1c27d4e85b6a0c12"
node scripts/widget-demo.mjs
```

macOS, Linux or Git Bash:

```bash
DEMO_REAL_URL=http://localhost:3000 DEMO_BOT_ID=bot_3f9a1c27d4e85b6a0c12 node scripts/widget-demo.mjs
```

The first line must say `REAL mode`. Then open http://localhost:4001. A chat button appears on a pretend bakery site whose styles are deliberately hostile, to show the widget is isolated.

Want to see the widget with **no database at all**? Run `npm run widget:demo` and open http://localhost:4001. It talks to a built-in mock that returns canned answers.

## Checks before you commit

```bash
npm run lint
npm run typecheck
npm test
npm run format:check
npm run build
```

## Environment variables

| Variable                                   | Required        | Notes                                                              |
| ------------------------------------------ | --------------- | ------------------------------------------------------------------ |
| `NEXT_PUBLIC_APP_URL`                      | Yes             | `http://localhost:3000` locally                                    |
| `NEXT_PUBLIC_WIDGET_URL`                   | No              | Where `widget.js` is served from. Empty means the app itself       |
| `NEXT_PUBLIC_PRODUCT_NAME`                 | No              | Display name. Defaults to "Askdot"                                 |
| `NEXT_PUBLIC_SUPABASE_URL`                 | Yes             | Base project URL only                                              |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`            | Yes             | Safe for browsers                                                  |
| `SUPABASE_SERVICE_ROLE_KEY`                | Yes             | Server only, never expose                                          |
| `OPENAI_API_KEY`                           | Yes             | Server only                                                        |
| `INNGEST_DEV`                              | No              | Set to `1` if you run `npm start` locally instead of `npm run dev` |
| `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | Production only | From the Inngest dashboard                                         |

Anything starting with `NEXT_PUBLIC_` is visible to every visitor. Never put a secret there.

## Troubleshooting

| Symptom                                       | Likely cause and fix                                                                                  |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Google sign-in says "provider is not enabled" | Switch Google **on** in Supabase, Authentication, Providers                                           |
| "No API key found" at sign-in                 | `NEXT_PUBLIC_SUPABASE_URL` has a path such as `/rest/v1/`. Use the base URL only                      |
| `permission denied for table ...`             | `0002_table_grants.sql` was not run                                                                   |
| Sources stay **pending**                      | The Inngest terminal is not running, or http://localhost:8288 does not list the app. Restart both     |
| Source **failed**: "The AI service is busy"   | OpenAI key has no credit or hit a limit                                                               |
| PDF **failed**: no readable text              | The PDF is scanned images. There is no OCR yet, so use a text PDF                                     |
| Answers always use the fallback message       | Source not completed yet, assistant has no content, or fill in **About your business**                |
| Widget shows nothing on the demo site         | Assistant is not **published**, wrong bot ID, or migration `0006` was not run                         |
| Odd, outdated behaviour after a code change   | Stop `npm run dev`, delete the `.next` folder, start again                                            |
| `EADDRINUSE` when starting the demo           | An older demo copy is running. Close it, or set `DEMO_SITE_PORT` and `DEMO_API_PORT` to other numbers |
| PowerShell ignores `set VAR=value`            | Use `$env:VAR = "value"` instead                                                                      |

## Production notes

Not covered here, but required before launch: set `NEXT_PUBLIC_APP_URL` to your real address, add it and your callback URLs in Supabase and Google, set both Inngest keys and register `/api/inngest` in the Inngest dashboard, and serve the app over HTTPS. See [architecture.md](architecture.md) for known limitations.
