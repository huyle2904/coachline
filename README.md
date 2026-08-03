# English Coach for Coding Agents

The working product name is **Coachline**. The implementation-ready MVP
definition is in [SPEC.md](SPEC.md).

## Run locally

Install dependencies and start the web app:

```text
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). With no Supabase
environment variables, the app uses an in-memory demo learner so the library,
settings, tokens, flashcards, session context, and MCP endpoint can be tried
immediately. Demo data resets when the server restarts.

For the private deployment, copy `.env.example` to `.env.local` and provide
all five values, including the service-role key and the allowlisted GitHub
user ID. The service-role key is used only by server-side route handlers.

Run the release checks with:

```text
pnpm typecheck
pnpm test
pnpm lint
pnpm build
pnpm start
```

The installer CLI is built as `@coachline/cli`:

```text
pnpm --filter @coachline/cli build
node packages/installer/dist/cli.js setup --agents codex,claude_code,opencode --scope global --url https://your-domain.example/api/mcp --token cln_...
```

The web app exposes the setup guide at `/setup`, the session context endpoint
at `/api/integration/context`, and the stateless MCP endpoint at `/api/mcp`.

## Production deployment

The recommended deployment uses Vercel for the Next.js application and
Supabase for GitHub authentication and PostgreSQL.

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`, `ALLOWED_GITHUB_USER_IDS`, and `APP_BASE_URL` in
the production environment.

`ALLOWED_GITHUB_USER_IDS` is a comma-separated list of GitHub user IDs that may
sign in, which supports a private multi-user launch without public
registration.

The legacy `OWNER_GITHUB_USER_ID` variable remains accepted for compatibility,
but new deployments should use `ALLOWED_GITHUB_USER_IDS`.

Supabase Auth must use the production site URL and the exact callback URL
`https://your-domain.example/auth/callback`.

Do not expose the Supabase service-role key or any OAuth client secret to the
browser, the repository, or Coding Agent configuration.

## Product goal

Let a Learner work with a Coding Agent normally while receiving a short English
correction or suggestion before the agent begins the requested task. Every
useful Learning Focus is recorded and later becomes reviewable material in a
web app.

## Confirmed experience

1. The Learner writes a normal coding prompt, usually in English.
2. The agent shows one short Coaching Line containing a correction or useful
   English suggestion, without an explanation.
3. The agent starts the coding task without waiting for confirmation.
4. The same Coding Agent sends one structured Learning Event, including its
   hidden Learning Explanation and English example, through Remote MCP.
5. The server validates and stores the event for the web app without another
   Model call.

## Coaching modes

- `off`: show no Coaching Line and collect no learning data.
- `on` (default): show and record feedback only when the turn contains
  learning value.
- `always`: show feedback on every Coaching Turn, but create a Learning Event
  only when the turn contains learning value.

The Learner Account stores the default Coaching Mode shared across Coding Agents.
`/coachline` overrides that mode only for the current conversation; the web
app changes the Learner Account default. Integrations load Learner Account
preferences when a Coding Agent session starts; already-open conversations
keep their current settings.

## Coaching depth

- `vocabulary`: correct spelling and word choice, and suggest useful Technical
  Terms.
- `balanced` (default): prioritize vocabulary and Technical Terms, while
  correcting grammar or a whole sentence when it has clear learning value.
- `full`: allow complete sentence correction for correctness and naturalness.

Example conversation overrides:

```text
/coachline depth vocabulary
/coachline depth balanced
/coachline depth full
```

Each Coaching Turn shows exactly one Learning Focus. A `full` turn may express
that focus by rewriting one complete sentence. Exactly that displayed Learning
Focus becomes one Learning Event; undisplayed issues are not stored in the MVP.

Coaching Lines use one visual signal:

- `🔤` for spelling, vocabulary, or word choice.
- `💡` for a Technical Term or useful new phrase.
- `✍️` for grammar or a rewritten sentence.
- `✅` for a natural prompt when Coaching Mode is `always`.

No additional `Coach:` prefix is shown.

For a Mixed-Language Prompt, `vocabulary` and `balanced` prioritize replacing
one Vietnamese phrase with useful English vocabulary or a Technical Term.
`full` may instead express the Learning Focus as a complete English sentence.

A Vietnamese Prompt may produce one useful English vocabulary or Technical
Term suggestion. It is not translated in full unless the Learner explicitly
asks for translation.

## Data minimization

Learning Events retain only the smallest Learning Excerpts needed to understand
the correction or suggestion. Full coding prompts, source code, logs, internal
URLs, and unrelated conversation context are not stored by default.

Deleting a Learning Item permanently removes its current underlying Learning
Events but allows the same suggestion to be learned again later. Marking an
item `Not useful` creates a Suppressed Learning Item: it is hidden and exact
normalized matches are excluded from future suggestions. Suppressions load
with Learner Account preferences at session start.

## Account scope

The MVP is a private allowlisted launch with public registration disabled.
The web app uses GitHub sign-in so the Learner can use it across devices.
Every preference, Learning Event, and Coding Agent credential is owned by a
Learner Account, allowing additional accounts to be introduced later without
changing the ownership model.

Each Coding Agent installation connects with its own revocable Agent Token.
Tokens are independently named and revoked, and grant only the learning-data
access required by the integration. Browser-based agent authorization is
deferred.

Coding Agents call one hosted Remote MCP endpoint over HTTPS. No local MCP
process or offline queue is installed in the MVP. A recording failure never
blocks the requested coding work. The integration shows at most one warning per
session when a Learning Event cannot be saved, rather than failing silently or
retrying continuously.

## Integration installer

The MVP includes one CLI installer that detects Codex, Claude Code, and
OpenCode; installs the shared coaching contract and each agent-specific hook;
configures the Remote MCP endpoint and Agent Token; and supports `status`,
`update`, and `uninstall`. Setup lets the Learner choose a global installation
for all projects or a project-scoped installation for one repository. Global
is the recommended default.

## Web learning experience

The MVP web app is a simple Learning Library for browsing recent corrections,
vocabulary, Language Issues, corrected English, and Technical Concepts.
Learners may review library items as basic front-and-back Flashcards.

The main view is a reverse-chronological `Recent Learning` list with four
filters: `All`, `Vocabulary`, `Grammar`, and `Technical Concepts`. Each item
shows the original Learning Excerpt, the correction or suggestion, and a short
explanation.

Exactly matching normalized terms, corrections, or rules appear as one Learning
Item with an encounter count and most-recent timestamp. The underlying Learning
Events remain distinct; the MVP does not use AI-based semantic deduplication.

Learning Explanations are written primarily in Vietnamese, while vocabulary,
corrected sentences, Technical Terms, and usage examples remain in English.
An optional simple English definition may supplement the Vietnamese
explanation.

The MVP does not include spaced-repetition scheduling, due dates, Recall
Ratings, fixed daily sessions, or adaptive review algorithms.

## Current architecture hypothesis

- TypeScript is the primary language across the web app, core server, Remote
  MCP endpoint, installer CLI, shared contracts, and Coding Agent integrations.
- Supabase managed provides PostgreSQL, GitHub authentication, and
  Learner Account-level Row Level Security.
- One Next.js App Router application hosts the Web/PWA, core HTTP endpoints,
  authentication callbacks, and a stateless `/api/mcp` endpoint.
- Each supported Coding Agent has its own integration while
  following one shared coaching behavior contract.
- The first release targets Codex Desktop and CLI, Claude Code CLI, and
  OpenCode CLI/TUI.
- The active Coding Agent creates the Coaching Line and complete structured
  Learning Event; the server does not run background AI in the MVP.
- Every Eligible Prompt receives the coaching policy through a Coding
  Agent-specific hook or equivalent integration; implicit Skill activation
  alone is insufficient, but model compliance is not presented as absolute.
- An MCP tool records structured learning events.
- The core server owns authentication, Agent Token verification, validation,
  exact-match aggregation, preferences, and persistence. It does not perform
  background AI enrichment or review scheduling in the MVP.
- The responsive Web/PWA lives in the same Next.js application. Private
  learning data is not cached for offline use.
- A Plugin becomes the installation and distribution unit after the personal
  workflow is stable.

## Design status

The product interview is complete for the MVP. `SPEC.md` is the implementation
source of truth, durable architectural decisions are recorded as ADRs, and
domain language is maintained in `CONTEXT.md`.

## ADR index

- [ADR-0001: Show coaching before task execution](docs/adr/0001-show-coaching-before-task.md)
- [ADR-0002: Support multiple coding-agent environments from the first release](docs/adr/0002-support-multiple-agent-environments-from-first-release.md)
- [ADR-0003: Store learning excerpts instead of full prompts](docs/adr/0003-store-learning-excerpts-instead-of-full-prompts.md)
- [ADR-0004: Launch privately with account-owned data](docs/adr/0004-launch-privately-with-account-owned-data.md)
- [ADR-0005: Use a hosted Remote MCP endpoint](docs/adr/0005-use-a-hosted-remote-mcp-endpoint.md)
- [ADR-0006: Strongly enforce coaching for every eligible prompt](docs/adr/0006-strongly-enforce-coaching-for-every-eligible-prompt.md)
- [ADR-0007: Use TypeScript across the MVP](docs/adr/0007-use-typescript-across-the-mvp.md)
- [ADR-0008: Use managed Supabase for data and authentication](docs/adr/0008-use-managed-supabase-for-data-and-authentication.md)
- [ADR-0009: Host web and stateless MCP in one Next.js app](docs/adr/0009-host-web-and-stateless-mcp-in-one-nextjs-app.md)
