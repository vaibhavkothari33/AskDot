# Deploying to Vercel (pebble-red.vercel.app)

Your public address for now is **https://pebble-red.vercel.app**. Use it exactly like that: `https`, no trailing slash, no path. When you add a custom domain later, repeat every step below with the new address.

## 1. Vercel: environment variables

Project, Settings, Environment Variables. Add these for **Production** (and Preview if you test there), then **redeploy**. Variables that start with `NEXT_PUBLIC_` are baked in at build time, so changing them needs a new build.

| Name                            | Value                                                                                        |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_APP_URL`           | `https://pebble-red.vercel.app`                                                              |
| `NEXT_PUBLIC_PRODUCT_NAME`      | `Pebble` (without it the site says "Assistly")                                               |
| `NEXT_PUBLIC_SUPABASE_URL`      | same as `.env.local` (base project URL only)                                                 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same as `.env.local`                                                                         |
| `SUPABASE_SERVICE_ROLE_KEY`     | same as `.env.local`. Server only.                                                           |
| `OPENAI_API_KEY`                | your key. Server only.                                                                       |
| `INNGEST_EVENT_KEY`             | from the Inngest dashboard. **Required in production**: the app refuses to start without it. |
| `INNGEST_SIGNING_KEY`           | from the Inngest dashboard. **Required in production.**                                      |
| `ADMIN_EMAILS`                  | your Google email, for `/admin`                                                              |
| `NEXT_PUBLIC_WIDGET_URL`        | leave empty (the widget is served from the app itself)                                       |
| `CLIENT_IP_HEADER`              | leave empty on Vercel                                                                        |

Never set `INNGEST_DEV` in production.

## 2. Supabase: where the domain goes

Dashboard, **Authentication, URL Configuration**:

1. **Site URL**: `https://pebble-red.vercel.app`
2. **Redirect URLs**: add
   - `https://pebble-red.vercel.app/**`
   - keep `http://localhost:3000/**` so local development still works

The app sends people back to `<your address>/auth/callback` after Google sign-in, and Supabase only allows addresses on this list. If it is missing you get an "invalid redirect" error or end up on localhost.

Nothing else in Supabase changes: **Authentication, Providers, Google** keeps its own callback (`https://<project-ref>.supabase.co/auth/v1/callback`), there is no CORS setting to touch (the browser never calls the database for data), and the storage bucket stays private.

If this is the same Supabase project you use locally, the database is already set up. If it is a new project, run migrations `0001` to `0010` in order, and the tests in `supabase/tests`.

## 3. Google Cloud: OAuth client

APIs and Services, Credentials, your OAuth client:

- **Authorized redirect URIs** must contain the Supabase callback above. It does not change when your site address changes.
- **Authorized JavaScript origins**: adding `https://pebble-red.vercel.app` is harmless and recommended.

OAuth consent screen: while the app is in "Testing", only the test users you list can sign in. To let anyone sign in, publish the app. Google then asks for a privacy policy and homepage address, so add privacy and terms pages first.

## 4. Inngest (background jobs)

Without this, sources stay "pending" forever.

1. Inngest dashboard, Apps, **Sync new app**, URL: `https://pebble-red.vercel.app/api/inngest`.
2. Copy the Event Key and Signing Key into Vercel (step 1) and redeploy.
3. Check the `ingest-source` function appears in the app's list.

## 5. Check it worked

- Open `https://pebble-red.vercel.app/robots.txt` and `/sitemap.xml`: the addresses must be `pebble-red.vercel.app`, not localhost.
- Sign in with Google. You should land on the dashboard, on the same address.
- Add a website source and wait for **Completed**.
- In the Install tab, add `pebble-red.vercel.app` (or your test site) as an allowed website, paste the snippet on a page, and ask a question. In production a page on localhost is not allowed unless you add it.

## Common problems

| Symptom                                   | Cause                                                                                 |
| ----------------------------------------- | ------------------------------------------------------------------------------------- |
| Sign-in returns to `localhost`            | Supabase Site URL or Redirect URLs not updated                                        |
| "Invalid redirect" after Google           | `https://pebble-red.vercel.app/**` missing from Redirect URLs                         |
| Whole site errors on first request        | `INNGEST_EVENT_KEY` or `INNGEST_SIGNING_KEY` missing in Vercel                        |
| Site says "Assistly"                      | `NEXT_PUBLIC_PRODUCT_NAME` not set in Vercel                                          |
| Sources stay pending                      | Inngest app not synced to `/api/inngest`                                              |
| Sitemap and share previews show localhost | `NEXT_PUBLIC_APP_URL` missing, or not redeployed after setting it                     |
| Answers cut off after about 10 seconds    | Function time limit: chat routes ask for 60 seconds; check your Vercel plan allows it |
