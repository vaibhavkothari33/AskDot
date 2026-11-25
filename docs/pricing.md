# Pricing plan (proposal, USD)

Status: proposal for the owner's decision. Nothing here is built into the product yet. Billing is not part of the MVP (CLAUDE.md: meter usage first, add checkout after validating demand). This document fixes the numbers so metering and limits can be built to match.

Vendor prices below (OpenAI, payment fees, hosting) change. **Re-check them before launch.** Every figure in the tables is derived from the stated assumptions, not from market research.

## 1. What a message costs us

Inputs from the code (`lib/limits.ts`): chat model `gpt-4.1-mini` at $0.40 per 1M input tokens and $1.60 per 1M output tokens; embeddings `text-embedding-3-small` at $0.02 per 1M tokens.

| Kind of message                                             | Typical tokens (in / out) | Cost per message | Per 1,000   |
| ----------------------------------------------------------- | ------------------------- | ---------------- | ----------- |
| Greeting, thanks, or nothing relevant found (no model call) | none                      | about $0.00      | about $0.00 |
| Typical grounded answer                                     | 2,500 / 150               | $0.00124         | $1.24       |
| Heavy (full source budget plus history)                     | 4,800 / 450               | $0.00264         | $2.64       |
| Worst case (maximum context and output)                     | 5,200 / 600               | $0.00304         | $3.04       |

Indexing is almost free: 100 pages of about 1,200 tokens each cost about $0.002 to embed.

**Planning figure: $1.24 per 1,000 messages typical, $3.04 worst case.** Message volume is the only cost that grows with usage. Fixed costs (hosting, database, background jobs, monitoring) are estimated at roughly $120 per month to start; verify against current vendor plans.

## 2. Plans

|                                 | **Free**         | **Starter**          | **Growth**           | **Scale**               |
| ------------------------------- | ---------------- | -------------------- | -------------------- | ----------------------- |
| Monthly price                   | $0               | **$19**              | **$49**              | **$129**                |
| Annual price (2 months free)    | $0               | **$190** ($15.83/mo) | **$490** ($40.83/mo) | **$1,290** ($107.50/mo) |
| Messages per month              | 150              | 1,000                | 5,000                | 15,000                  |
| Daily message cap per assistant | 20               | 100                  | 400                  | 1,200                   |
| Assistants                      | 1                | 3                    | 10                   | 25                      |
| Knowledge sources per assistant | 5                | 25                   | 50                   | 100                     |
| Allowed website domains         | 1                | 3                    | 10                   | 25                      |
| "Powered by" line in the widget | required         | required             | removable            | removable               |
| Visitor chat history kept       | 30 days          | 30 days              | 90 days              | 90 days                 |
| Support                         | community / docs | email                | email, priority      | email, priority         |

Notes:

- Messages are counted when a visitor or a preview chat gets an answer from the model or the fallback. Greetings and "nothing found" replies cost us nothing and should not count against the plan. This is generous to customers and is easy to explain: "you are charged for answers, not hellos."
- The 100 per day cap chosen for Phase 4 is the Starter value. Phase 4 ships it as one fixed default; plan-based caps arrive with metering in Phase 5.
- Annual pricing is ten times the monthly price (about 17% off). It is paid up front, which also improves cash flow and reduces churn.
- Everything is USD. Regional or INR pricing can be added later without changing the structure.

## 3. Margins (all quota used, payment fee assumed 5% + $0.50)

| Plan    | Cost, typical | Cost, worst | Net margin, typical | Net margin, worst   |
| ------- | ------------- | ----------- | ------------------- | ------------------- |
| Free    | $0.19         | $0.46       | cost of acquisition | cost of acquisition |
| Starter | $1.24         | $3.04       | 86%                 | 76%                 |
| Growth  | $6.20         | $15.20      | 81%                 | 63%                 |
| Scale   | $18.60        | $45.60      | 80%                 | 59%                 |

Real customers rarely use their full quota, so actual margins will be higher.

**Free tier cost.** If every free user used all 150 messages: $0.19 each typical, $0.46 worst. A thousand active free users would cost roughly $186 to $456 per month. That is the price of acquisition; keep it bounded with the low cap, one workspace per Google account, and required branding.

**Break-even** against about $120 per month of fixed cost at 60% quota use: about 8 Starter customers, or 3 Growth, or 2 Scale.

## 4. Going over the limit

- **Never bill silently.** At 80% of the monthly messages, show a banner in the dashboard. At 100%, the widget answers with the owner's fallback message and the dashboard explains why and offers an upgrade.
- **Optional message packs:** **$8 per extra 1,000 messages**, bought explicitly by the owner (about 74% net margin typical, about 58% worst case). Packs expire at the end of the billing period.
- Owners can upgrade or downgrade at any time. Upgrades apply at once (prorated); downgrades apply at the next renewal.

## 5. Why these numbers

- **Free** is large enough to test a real assistant on a real site, and small enough that free users cost cents.
- **Starter** targets a single small business: three assistants and 1,000 answers cover most small sites.
- **Hard cap (current):** no account may have more than 2 assistants whatever its plan, except admins (`ADMIN_EMAILS`), who are not limited. Change `MAX_ASSISTANTS_PER_ACCOUNT` in `lib/plans.ts` before selling a plan that promises more.
- **Growth** is the main plan. The step from Starter is the right price to remove the branding and get longer history.
- **Scale** is for busy sites or agencies, with enough headroom to keep the worst-case margin near 60%.
- Pricing per **answer** keeps us honest: the cost that grows is exactly the thing that is metered.

## 6. How to enforce it (Phase 5)

1. Add a `plans` definition and a `subscriptions` table (workspace, plan, interval, status, period start and end).
2. Record one `usage_events` row per answer (tokens and cost are already stored on each message).
3. Check the plan limits before expensive work: messages (monthly and daily), assistants, sources, domains.
4. Show usage in the dashboard with the 80% and 100% states above.
5. Billing provider: a **merchant of record** (for example Paddle or Lemon Squeezy) is the simplest for a small team because it handles global sales tax and VAT. Stripe is cheaper per transaction but leaves tax compliance to you, and its availability depends on where the business is registered. Decide after the first paying pilot users; verify current fees and country support.

## 7. Open decisions for the owner

- Are the four plan names and prices right, or should the paid plans start higher or lower?
- Is 150 free messages per month the right free allowance (more is friendlier, fewer is cheaper)?
- Should branding removal start at Growth (proposed) or Starter?
- Merchant of record or direct Stripe?
- Add an INR (or other regional) price list at launch, or later?
