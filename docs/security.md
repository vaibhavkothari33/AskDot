# Security review (Phase 5)

Scope: every HTTP endpoint, the database policies and functions, rate limits, the widget's public API, uploads and crawling, secrets, and the new admin page. Method: reading the code and SQL and writing tests for each fix. **This is a code review, not a penetration test.** Nothing here was tested against a deployed system, and the new SQL has not been run against a live database yet (run the checks listed at the end).

## Findings

Severity is the impact if exploited, not how likely it is.

| #   | Severity | Finding                                                                                                                                                                                                                     | Status                                                                                                                         |
| --- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 1   | High     | **Plan limits could be skipped.** Signed-in users could write to `assistants` directly through the database API (the anon key is public and every user holds a JWT), so the "assistants per plan" limit was only a UI rule. | Fixed: migration `0009` revokes insert, update and delete; writes go through the server after the membership and plan checks.  |
| 2   | High     | **Unlimited free workspaces.** `create_workspace()` could be called repeatedly, giving a fresh Free allowance each time.                                                                                                    | Fixed: one workspace per user, enforced in the function with a lock so concurrent calls cannot race.                           |
| 3   | Medium   | **Public widget settings had no rate limit.** Unauthenticated, three database reads per call.                                                                                                                               | Fixed: 120 per minute per network address (browsers also cache for 30 s).                                                      |
| 4   | Medium   | **Conversation flooding.** A bot could invent unlimited visitor ids and create empty conversations; only a shared per-address limit applied.                                                                                | Fixed: 10 new chats per visitor id per hour, 300 per assistant per hour, on top of the address limit.                          |
| 5   | Medium   | **No cross-site write protection beyond cookie attributes.**                                                                                                                                                                | Fixed: dashboard writes and sign-out are refused when `Origin` or `Sec-Fetch-Site` says the request came from another website. |
| 6   | Medium   | **Request bodies were only size-checked by the declared length.** A chunked or lying request could be buffered in full.                                                                                                     | Fixed: bodies are counted as they stream and cancelled at the limit (dashboard 64 KB, public 16 KB).                           |
| 7   | Medium   | **Source creation and retries were unthrottled.** Each one triggers a crawl or an embedding run, and a crawl makes our server fetch a third-party site.                                                                     | Fixed: 30 per workspace per hour, counted in Postgres.                                                                         |
| 8   | Medium   | **No security headers.** Dashboard could be framed (clickjacking).                                                                                                                                                          | Fixed: `X-Frame-Options`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS in production.    |
| 9   | Medium   | **Client address was whatever `X-Forwarded-For` said.** Where no trusted proxy overwrites it, a visitor can fake it and dodge every per-address limit.                                                                      | Mitigated: set `CLIENT_IP_HEADER` to the header your platform sets itself. Unset keeps the old behaviour (correct on Vercel).  |
| 10  | Medium   | **Production could start with an unauthenticated job endpoint** if the Inngest keys were forgotten.                                                                                                                         | Fixed: production refuses to start without `INNGEST_SIGNING_KEY` and `INNGEST_EVENT_KEY` (unless `INNGEST_DEV` is set).        |
| 11  | Low      | Workspaces could be renamed or deleted directly through the database API. No feature uses it.                                                                                                                               | Fixed with #1 (privileges revoked).                                                                                            |
| 12  | Low      | The signed-in preview chat limiter is in memory, per server instance.                                                                                                                                                       | Accepted: it needs a session, and the monthly allowance bounds cost. Replace with the Postgres limiter if abuse appears.       |
| 13  | Low      | Monthly allowance is a soft limit; simultaneous requests can overshoot by a few answers.                                                                                                                                    | Accepted: the daily cap and rate limits bound it.                                                                              |
| 14  | Low      | Plan checks are read-then-insert, so a burst can create one or two extra assistants.                                                                                                                                        | Accepted.                                                                                                                      |
| 15  | Info     | No full Content-Security-Policy. Next.js needs per-request nonces to do this safely.                                                                                                                                        | Open (see below).                                                                                                              |
| 16  | Info     | `npm audit` shows 7 advisories, all transitive inside `inngest`; the only fix is a breaking downgrade.                                                                                                                      | Accepted and documented. Re-check on each Inngest upgrade.                                                                     |

## Checked and found sound

- **Tenant isolation.** Every tenant table has RLS, members read only their own workspace, and writes come from the server with the workspace taken from the caller's own membership, never from the browser. SQL tests cover each table (`supabase/tests/rls*.sql`).
- **Privileged functions.** Rate limiter, retrieval, chunk activation, admin views and usage aggregation are revoked from `public`, `anon` and `authenticated`; only `service_role` can run them. This matters: a callable rate limiter would let anyone exhaust another business's daily cap.
- **Secrets.** The service-role key is imported only in server-only modules; no secret has a `NEXT_PUBLIC_` prefix; the logger redacts keys named like secrets; widget code contains no credentials.
- **Public widget API.** Origin must match the assistant's allowed websites (subdomains allowed, look-alikes rejected), CORS is granted only to approved origins, conversation ids are bound to one assistant and one visitor (constant-time compare), and the origin check is treated as a hint, not authentication. Rate limits and the daily cap are the real protection, as intended.
- **Crawling.** HTTP and HTTPS only, private and metadata ranges blocked, DNS checked at connect time, redirects revalidated, size, time and redirect limits.
- **Uploads.** Extension, type and file signature checked; private storage; random keys; declared size required and capped.
- **Output.** Replies render as plain text, no HTML; links are clickable only on a source's own domain.
- **Prompt injection.** Rules live only in the system message; sources and questions are delimited, neutralised data.
- **Sign-in redirect.** The `next` parameter must be a relative path (no open redirect).
- **Errors.** Clients get a code, a message and a request id; stack traces and provider errors stay in the logs.

## Admin page (`/admin`)

- Access is a **verified Google email on the `ADMIN_EMAILS` list** (exact match, case-insensitive; no domain or wildcard matching). An empty or missing list means nobody.
- Every admin page and every admin action calls `requireAdmin()` itself; hiding a link is not authorisation. Signed-out visitors go to login, everyone else gets a plain 404.
- The cross-tenant SQL functions (`admin_workspaces`, `admin_totals`) can only be executed by the server's service role. They return customer emails, so the page says not to share screenshots.
- Plan changes are logged (`admin_plan_changed`: who, which workspace, which plan; ids only).
- It is read-mostly: the only write is setting a workspace's plan. There is no impersonation, no data export and no deletion.
- Keep the list short, and use a Google account with two-step verification.

## Still open

1. **Full Content-Security-Policy** with nonces for the dashboard.
2. **Shared limiter for the preview chat** if the app ever runs on several instances.
3. **Bot protection** (a challenge) on the public widget, if abuse shows up in the logs. Nothing in the data suggests it yet; the daily caps limit the damage.
4. **Monitoring and alerts.** Rate-limit hits, plan-limit hits, failed admin attempts and job failures are logged but nothing alerts on them yet (next Phase 5 task).
5. **Backups and restore test**, and a data-deletion path for a customer who asks (workspace delete is currently blocked at the API; it needs a server action that also removes stored files).
6. **Pen test or external review** before real customers with sensitive content.
7. **Dependency updates** (Inngest advisories above).

## Deployment checklist

- `NEXT_PUBLIC_APP_URL` is the real HTTPS address.
- `INNGEST_SIGNING_KEY` and `INNGEST_EVENT_KEY` are set, and `/api/inngest` is registered in Inngest.
- `CLIENT_IP_HEADER` is set correctly for your host (empty on Vercel).
- `ADMIN_EMAILS` lists only the people who need it.
- Supabase: Google is the only provider, redirect URLs list only your real domain, the Email provider is off.
- Migrations `0001` to `0010` have run and every `supabase/tests/rls*.sql` prints only `PASS` lines.
- The Supabase service-role key exists only in server environment settings.

## How to re-check

Run these in the Supabase SQL editor (all roll back): `supabase/tests/rls.sql`, `rls_knowledge.sql`, `rls_chat.sql`, `rls_widget.sql`, `rls_usage.sql`, `rls_subscriptions.sql`, `rls_hardening.sql`, `rls_admin.sql`. Application-side checks run with `npm test` (`tests/security.test.ts`, `tests/public-widget.test.ts`, `tests/admin.test.ts`, `tests/ingestion-security.test.ts`).

## Suspending an account

Admins can suspend a workspace from `/admin` (migration `0011_moderation.sql`). Its dashboard pages, authenticated API and public widget stop; nothing is deleted and it can be reinstated. The table is readable and writable only by the server. If the migration has not been run, nothing counts as suspended; any other database error fails the request instead of letting a suspended account through. Limits: queued ingestion jobs still finish, and the same person can register with a different Google account.
