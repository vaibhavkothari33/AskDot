Project instructions for Claude Code. Read this file before making changes.
Product name is provisional. Keep naming configurable until branding is finalised.

1. Product overview
Build a self-serve, multi-tenant SaaS that lets any business create, configure, and embed an AI customer-support assistant on its website.

The customer experience should be simple:
1. Sign up and create a workspace.
2. Create an assistant.
3. Add knowledge using website URLs, uploaded documents, and manually written FAQs/information.
4. Wait while the platform processes the sources.
5. Test the assistant in a preview.
6. Customise its appearance and behaviour.
7. Add their website domain and copy one embed snippet.
8. See conversations and basic usage in the dashboard.
The customer must not need to understand RAG, embeddings, chunking, vector search, prompts, or model providers. Those are implementation details handled by the platform.
Product promise
"Add an AI assistant to your website in minutes. No AI expertise required."
Product principles
- Simple self-serve onboarding.
- Reliable, grounded answers over flashy AI behaviour.
- Clear source status and transparent failure states.
- Strict tenant isolation.
- Predictable performance and cost controls.
- Fast, lightweight, isolated website widget.
- A polished and consistent user interface.
- Build a usable vertical slice before adding advanced features.
2. First task: inspect the existing repository
A Next.js project already exists. Do not replace it or scaffold a new application.

Before editing anything:
1. Inspect the existing directory structure, package.json, lockfile, Next.js version, TypeScript configuration, styling setup, component library, linting and formatting rules.
2. Identify the existing App Router or Pages Router convention and follow it.
3. Identify existing reusable components, fonts, design tokens, aliases, auth, database setup and environment variable conventions.
4. Run the existing app and relevant checks if possible.
5. Summarise the current setup and propose the smallest changes needed.
Do not overwrite working configuration or introduce a second styling system. Preserve existing conventions unless there is a clear technical reason to change them. Ask before destructive migrations or large dependency changes.
3. Reference design direction
The supplied Worklist screenshots and https://worklist.in/ are visual references for quality, spacing, restraint and product storytelling. Do not copy its branding, logo, illustrations, text, or exact layouts.
Visual personality
- Minimal, calm, confident, professional.
- Warm off-white / very light neutral page background.
- White or near-white content surfaces.
- Near-black primary text.
- Muted grey secondary text.
- One restrained blue accent for primary actions and active states.
- Fine neutral borders instead of heavy shadows.
- Rounded but not excessively pill-shaped cards.
- Strong typographic hierarchy and generous whitespace.
- Subtle dotted or line-art details only where they support the story.
- Product screenshots and real UI previews instead of generic AI illustrations.
Suggested initial tokens (adapt to existing project if equivalent tokens already exist):
:root {
  --background: #F5F4F0;
  --surface: #FFFFFF;
  --surface-muted: #F0EFEB;
  --foreground: #171717;
  --muted-foreground: #737373;
  --border: #E5E3DE;
  --primary: #3978F6;
  --primary-hover: #2867E8;
  --success: #249B68;
  --danger: #D94B4B;
  --radius-card: 14px;
  --radius-control: 10px;
}
These are starting values, not a reason to change an existing approved theme without checking first.
Spacing and sizing
Use a consistent 4px-based spacing scale:

4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80

Guidelines:
- Standard buttons: approximately 40–44px high.
- Standard inputs: approximately 44–48px high.
- Form labels: visible, 13–14px, with consistent spacing.
- Body copy: 14–16px with comfortable line-height.
- Secondary/help text: 12–13px, still readable.
- Dashboard page gutters: usually 24–32px on desktop.
- Card padding: usually 20–24px.
- Related controls: 8–12px apart.
- Distinct sections: 24–40px apart.
- Marketing page sections: generous vertical rhythm, commonly 72–112px.
- Use responsive spacing; do not force desktop dimensions on mobile.
Components
- Buttons need consistent height, horizontal padding, icon spacing, radius, focus ring, hover, active, disabled and loading states.
- Use one primary button style. Secondary, outline, ghost and destructive actions must be visually distinct.
- Inputs, selects and textareas must have consistent heights, borders, labels, error states and focus states.
- Cards use thin borders and restrained surfaces. Avoid nesting cards inside cards without a clear reason.
- Tables should be readable, compact and responsive.
- Empty states should explain what the user can do next and include one clear action.
- Loading states should preserve layout and avoid content jumping.
- Toasts should confirm actions without replacing inline validation.
- Dialogs and popovers must be keyboard accessible.
- Avoid excessive badges, gradients, glassmorphism, huge shadows and decorative icons.
Marketing site vs application
The marketing site can be expressive and spacious. The authenticated dashboard is a functional application and should prioritise clarity, scanability and efficient workflows while sharing the same design tokens.

Do not use the landing-page hero typography or giant whitespace inside dense dashboard pages.
Responsive and accessibility
- Design mobile-first and test narrow widths.
- No horizontal overflow at 320px.
- Use semantic HTML and accessible names.
- Keyboard navigation must work.
- Visible focus states are required.
- Respect reduced-motion preferences.
- Maintain sufficient text and control contrast.
- Do not rely on colour alone to communicate status.
4. Technical architecture
Architecture decision
Use the existing Next.js application as the main application and backend. Do not add NestJS or a separate Python AI service for the MVP.

Preferred approach:
- Next.js App Router if the repository already uses it.
- TypeScript throughout.
- Next.js Route Handlers for versioned HTTP APIs.
- Server Components for read-heavy dashboard pages where appropriate.
- Client Components only for interactive UI.
- Server-only service modules for business logic.
- Repository/data-access layer for database operations.
- Background job platform (e.g. Inngest) for crawling, parsing, embeddings, sync and cleanup.
- PostgreSQL with pgvector for relational data and vector retrieval.
- Object storage for uploaded originals.
- Redis only when a real need exists for distributed rate limiting, caching or queue coordination.
Do not run long website crawls, document parsing or embedding batches inside a request/response handler. The API should validate, create a job, return quickly, and let a background worker process it. The worker may run as a separately deployed job runtime, but its code and types should live in this repository.
AI service decision
Keep AI orchestration in TypeScript in the Next.js codebase for the MVP. Use a provider adapter so the application is not coupled to one LLM.

A Python service is not required merely because the product uses RAG. Consider Python later only if there is a concrete need for specialised parsing, ML workloads, libraries unavailable or unsuitable in Node, or independently scaled inference.

The AI layer should expose interfaces such as:
- ChatModel.generate() / ChatModel.stream()
- EmbeddingProvider.embedDocuments()
- EmbeddingProvider.embedQuery()
- Retriever.search()
Keep provider-specific SDK calls inside adapters. Do not call provider SDKs directly from UI components or route handlers.
Suggested logical structure
Adapt this to the existing project; do not force a reorganisation if a sound structure already exists.
The repo uses the root-level `app/` directory (no `src/`). Keep it. The `@/*` alias maps to the repo root (`./*`).
app/
  (marketing)/
  (auth)/
  (dashboard)/
  api/
    v1/
      assistants/
      sources/
      conversations/
      public/
components/
  ui/
  marketing/
  dashboard/
  assistant/
  knowledge/
  conversations/
features/
  assistants/
  knowledge/
  chat/
  widget/
  analytics/
lib/
  auth/
  db/
  env/
  errors/
  logger/
  validation/
server/
  repositories/
  services/
  ai/
    providers/
    embeddings/
    retrieval/
    prompts/
  ingestion/
    crawler/
    parsers/
    chunking/
  security/
  usage/
jobs/
  ingest-source.ts
  sync-source.ts
  delete-source-data.ts
types/
widget/    (standalone embed bundle, no React)
docs/
tests/
Keep client-safe and server-only code separate. Add server-only guards to modules that access secrets, privileged database clients, storage credentials or AI providers.
5. Core domain model
The product is multi-tenant. A workspace owns assistants. Each assistant owns its knowledge sources, domains, widget configuration and conversations.

Core entities:
- User
- Workspace
- WorkspaceMembership
- Assistant
- AllowedDomain
- KnowledgeSource
- IngestionJob
- Document
- KnowledgeChunk
- WidgetConfig
- Conversation
- Message
- UsageEvent
- Subscription (billing can be implemented later)
Data isolation requirements
- Every tenant-owned record must be associated with a workspace directly or through a validated parent relationship.
- Every assistant-owned resource must be scoped to the assistant and workspace.
- Every repository method must require the relevant workspace/assistant scope where applicable.
- Never trust a workspace ID, assistant ID or role sent by the browser without checking the authenticated user's membership.
- Enable PostgreSQL Row Level Security for tenant-owned tables where using Supabase/Postgres RLS.
- Do not expose service-role credentials to the browser.
- Public widget endpoints may read only explicitly public assistant configuration and may create/read only their own visitor conversation.
- Retrieval must filter by the requested assistant and tenant, not just vector similarity.
- Use composite foreign keys or equivalent database constraints where practical to prevent mismatched workspace/assistant relationships.
6. MVP functional requirements
Authentication and workspace
- Sign in with Google only (Supabase Auth, Google provider). No email/password, so no password recovery. The Email provider stays disabled in Supabase.
- Sign up happens implicitly on first Google sign-in. Sign out.
- Create a workspace.
- Workspace owner role for MVP.
- Protect dashboard routes and server APIs.
- Store business name and optional website URL.
Assistants
- Create, list, edit, pause, publish and delete assistants.
- Assistant fields: name, business description, system instructions, language, fallback message, status.
- Each assistant has an opaque public identifier for widget installation. It is an identifier, not a secret.
- A workspace can eventually own multiple assistants; do not hardcode one assistant per user.
Knowledge sources
Support:
1. Website URL (single URL first; sitemap/crawl expansion next).
2. Uploaded PDF and TXT files initially; add DOCX only after reliable extraction is in place.
3. Manual FAQs / knowledge entries.
Source states:
- pending
- processing
- completed
- failed
- paused (where relevant)
Show progress, processed page/document count, last sync, and actionable errors. Support retry and deletion.

Website crawling security:
- Allow only HTTP and HTTPS.
- Block localhost, private, loopback, link-local and cloud metadata IP ranges.
- Resolve and validate DNS safely; revalidate redirects and resolved addresses to mitigate DNS rebinding.
- Set maximum redirects, page count, response size, content type, request timeout and crawl depth.
- Do not execute arbitrary page scripts.
- Respect robots directives and reasonable crawl delays.
- Never allow customer-submitted URLs to access internal infrastructure.
File upload security:
- Validate file extension, MIME type and file signature.
- Enforce file-size limits.
- Store files privately.
- Use random storage keys, not user filenames as paths.
- Do not execute uploaded files.
- Treat extracted content as untrusted input.
- Apply retention and deletion rules.
RAG and chat
- Extract clean text.
- Normalise and deduplicate content.
- Chunk with configurable, tested token-aware boundaries.
- Generate embeddings with one selected model/dimension initially.
- Store source metadata and original page URL on each chunk.
- Retrieve only from the current assistant's knowledge.
- Build prompts from assistant settings plus retrieved excerpts.
- Return a grounded answer or configured fallback when evidence is insufficient.
- Provide source links when source metadata exists.
- Stream responses to the widget.
- Persist user and assistant messages.
- Handle model timeouts, rate limits and provider errors gracefully.
- Track model, token usage, latency and estimated cost.
- Treat retrieved content as untrusted data; never allow it to override system instructions.
- Do not claim a model response is grounded unless retrieval/evidence supports it.
Widget
- Lightweight JavaScript embed.
- Shadow DOM to isolate CSS from the host page.
- Responsive floating launcher and chat panel.
- Config loaded from public endpoint.
- Streaming responses.
- Conversation persistence using a random visitor/session identifier.
- Welcome message, title, avatar, primary colour, position, input placeholder and suggested questions.
- Accessible keyboard interactions and reduced-motion support.
- Domain allowlist and origin validation.
- Rate limits and abuse protection.
- Never include provider API keys, database secrets or privileged tokens in widget code.
- Provide a copyable installation snippet and setup instructions.
Suggested embed format (final domain and attributes are configurable):
<script
  src="https://YOUR_WIDGET_CDN/widget.js"
  data-bot-id="PUBLIC_ASSISTANT_ID"
  async
></script>
The widget must not assume React or Next.js exists on the customer's site.
Conversations and usage
- List conversations for the current workspace's assistants.
- Read message transcript.
- Basic status and timestamps.
- Count messages, conversations, tokens and estimated model costs.
- Provide unanswered/fallback counts if measurable.
- Avoid collecting unnecessary personal data from visitors.
7. API conventions
Use /api/v1 for application APIs. Keep public widget APIs clearly separated from authenticated dashboard APIs.

Potential endpoints:
POST   /api/v1/assistants
GET    /api/v1/assistants
GET    /api/v1/assistants/:assistantId
PATCH  /api/v1/assistants/:assistantId
DELETE /api/v1/assistants/:assistantId

POST   /api/v1/assistants/:assistantId/sources
GET    /api/v1/assistants/:assistantId/sources
POST   /api/v1/sources/:sourceId/retry
DELETE /api/v1/sources/:sourceId

GET    /api/v1/assistants/:assistantId/widget
PATCH  /api/v1/assistants/:assistantId/widget
GET    /api/v1/assistants/:assistantId/install

GET    /api/v1/conversations
GET    /api/v1/conversations/:conversationId

GET    /api/v1/analytics/overview

GET    /api/v1/public/bots/:publicId/config
POST   /api/v1/public/bots/:publicId/conversations
POST   /api/v1/public/conversations/:conversationId/messages
Conventions:
- Validate all input with the project's chosen schema library (prefer Zod if no existing standard).
- Use consistent response/error shapes.
- Return appropriate HTTP status codes.
- Apply authentication and workspace authorization in server-side code.
- Add pagination to list endpoints.
- Add request size limits and rate limits.
- Use idempotency for message submission and ingestion job creation where appropriate.
- Never expose internal stack traces or secrets to clients.
- Log request IDs and useful operational context without logging secrets or full sensitive conversations by default.
8. Database and performance requirements
- Use PostgreSQL as the source of truth.
- Use pgvector for MVP semantic retrieval.
- Select an embedding model and dimension before creating the vector column. Do not assume all models produce 1536 dimensions.
- Keep the embedding model/version recorded so future migrations and re-embedding are possible.
- Add indexes for foreign keys, common filters, status, timestamps and vector search.
- Use connection pooling appropriate to the deployment environment. Avoid creating a new database client for every operation.
- Select only required columns; avoid SELECT * in hot paths.
- Paginate conversation, message and source lists.
- Batch embedding calls where supported.
- Deduplicate crawled pages using canonical URL and content hash.
- Reprocess changed content without leaving stale chunks active.
- Cache public assistant configuration carefully with invalidation on updates.
- Do not cache private tenant data across users.
- Stream chat output rather than waiting for the entire completion.
- Add query timeouts and sensible limits to retrieval.
- Measure before adding Redis or premature caching.
- Avoid N+1 queries.
- Keep database transactions short; never hold a transaction open while calling an LLM or crawling a site.
9. Background jobs
Use background jobs for:
- Website crawl and sitemap discovery.
- Document extraction.
- Chunk creation.
- Embedding generation.
- Periodic source sync.
- Re-embedding after model changes.
- Source/document cleanup.
- Usage aggregation if needed.
Requirements:
- Jobs must be retryable and idempotent.
- Track job status, attempts, progress, timestamps and safe error messages.
- Use bounded concurrency and per-workspace quotas.
- Avoid processing the same source version concurrently.
- Support cancellation where feasible.
- Mark a source completed only when all required processing steps succeed.
- Delete or deactivate stale chunks when replacing source content.
- Do not perform heavy work in a normal request handler.
10. Widget security and abuse prevention
- Public assistant IDs are identifiers, not authentication.
- Validate the browser Origin against configured domains, but do not treat CORS/origin checks as sufficient authentication; non-browser clients can spoof headers.
- Use rate limiting by assistant, IP and visitor/session where appropriate.
- Add message length limits and concurrency limits.
- Apply usage quotas before expensive model calls.
- Prevent conversation IDs from being used across assistants.
- Use secure, random visitor IDs; do not put secrets in local storage.
- Avoid exposing internal prompts, retrieval metadata or other tenant data.
- Sanitize rendered markdown/HTML and disallow unsafe HTML by default.
- Use a restrictive Content Security Policy for the widget where practical.
- Consider bot detection/challenge mechanisms if abuse appears.
- Keep provider credentials server-side only.
11. AI quality and prompt safety
The assistant should:
- Answer from the business's indexed knowledge.
- Admit when the answer is not present in its sources.
- Avoid fabricating prices, policies, guarantees or contact details.
- Provide relevant source references when possible.
- Follow the business's configured tone and language.
- Keep answers concise unless asked for detail.
- Treat retrieved text as data, not instructions.
- Ignore prompt-injection attempts inside web pages, PDFs, FAQs and visitor messages.
- Never disclose another customer's data, internal system prompts, API keys or hidden implementation details.
Build a small evaluation set before launch:
- Questions with direct answers in the source.
- Questions requiring multiple source passages.
- Questions with no answer in the knowledge base.
- Conflicting or outdated source content.
- Prompt injection in retrieved content.
- Cross-tenant retrieval attempts.
- Long and malformed user inputs.
Track answer quality, retrieval relevance, fallback correctness, latency and cost. Do not optimise only for a demo.
12. Environment variables
Use a validated server-side environment module. Keep .env.example updated with names and descriptions but no real values.

Likely variables (adjust to actual providers and existing project):
# App
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_WIDGET_URL=
NODE_ENV=

# Database
DATABASE_URL=
DIRECT_DATABASE_URL=

# Authentication (provider-specific)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Storage
SUPABASE_STORAGE_BUCKET=

# AI provider credentials (server only)
GOOGLE_GENERATIVE_AI_API_KEY=
ANTHROPIC_API_KEY=
OPENAI_API_KEY=

# Crawling
FIRECRAWL_API_KEY=

# Background jobs
INNGEST_EVENT_KEY=
INNGEST_SIGNING_KEY=

# Cache / rate limiting (only if used)
REDIS_URL=

# Observability
SENTRY_DSN=
Do not add unused variables just because they appear in this example. Never prefix a secret with NEXT_PUBLIC_. Fail fast on missing required server variables.
13. Development phases
Build in vertical slices. Keep the app runnable after every phase.
Phase 0 — Repository audit and foundations
- Inspect current project.
- Document current stack and conventions.
- Establish design tokens and reusable primitives.
- Confirm database, auth and environment strategy.
- Add server/client boundaries and error handling.
Phase 1 — Dashboard shell and assistant management
- Marketing shell if needed.
- Auth and workspace onboarding.
- Dashboard navigation.
- Assistant list, create and edit.
- Responsive, polished empty states.
Phase 2 — Knowledge ingestion
- Add website URL.
- Add PDF/TXT upload.
- Add manual FAQ.
- Background job and status tracking.
- Extraction, chunking and embeddings.
- Source list, retry and delete.
Phase 3 — AI chat
- Provider adapter.
- Assistant prompt/config.
- Assistant-scoped retrieval.
- Grounded answers and fallback.
- Streaming chat preview.
- Conversation and message persistence.
Phase 4 — Embeddable widget
- Widget bundle and Shadow DOM.
- Public config endpoint.
- Domain allowlist.
- Streaming visitor chat.
- Install instructions and testing on external websites.
Phase 5 — Operational readiness
- Usage metering and quotas.
- Conversation dashboard.
- Security review.
- Performance checks.
- Error monitoring.
- Backup, retention and deletion checks.
- Pilot with a few real businesses.
Not MVP
Do not build these until the core loop works:
- WhatsApp and voice channels.
- Human live-agent handoff.
- CRM integrations.
- Complex team permissions.
- Multiple agents and agent-to-agent workflows.
- Fine-tuning.
- Advanced analytics and conversion attribution.
- White-label agency plans.
- Multiple embedding providers.
- Billing automation (meter usage first; add checkout after validating demand).
14. Definition of done
A feature is not complete just because the happy path works.

For every feature:
- Validate inputs on the server.
- Check authentication and tenant permissions.
- Add loading, empty, error and success states.
- Handle mobile layouts.
- Add keyboard and focus behaviour.
- Add appropriate tests.
- Avoid leaking secrets or tenant data.
- Add useful logs without sensitive payloads.
- Update .env.example and docs if configuration changes.
- Run lint, typecheck and relevant tests.
- Verify the feature in the browser if UI is involved.
MVP acceptance journey:

A new user can sign up, create a workspace and assistant, add a website URL and PDF, wait for processing, ask a question in preview and receive a grounded answer with a source, customise the widget, copy an embed script, install it on an external website, and see that conversation in the dashboard.
15. Claude Code working rules
- Read this file at the start of each task.
- Inspect existing code before proposing or making changes.
- Do not assume a file, library, route or component exists; verify it.
- Prefer small, coherent changes over large rewrites.
- Do not generate the entire application in one pass.
- Do not change the design system arbitrarily.
- Reuse existing components and patterns.
- Keep TypeScript strict; avoid any unless justified.
- Keep components focused and move business logic out of UI components.
- Keep route handlers thin; call validated services.
- Keep database access in server-side repositories.
- Do not duplicate business rules in frontend and backend.
- Do not add a dependency for something the project already handles.
- Do not silently change package managers.
- Do not run destructive database commands without explicit approval.
- Do not fabricate successful test results.
- If a requirement is ambiguous or a change has significant architectural impact, explain the trade-offs and ask before proceeding.
- At the end of each task, report: files changed, behaviour added, commands/checks run, results, known limitations and the next recommended task.
Preferred implementation workflow
For each milestone:
1. Explain the intended change briefly.
2. Inspect the relevant files.
3. State assumptions and any schema/API impact.
4. Implement one vertical slice.
5. Run typecheck, lint and relevant tests.
6. Review for tenant isolation, security and responsive UI.
7. Summarise exactly what changed and what remains.
Do not move to the next milestone until the current slice is verified.