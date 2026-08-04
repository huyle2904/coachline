# Coachline — MVP Specification

**Status:** Ready for implementation
**Audience:** Product owner and implementers
**Working name:** Coachline
**Primary release:** Public GitHub-only self-service beta
**Last updated:** 2026-08-04

## 1. Product definition

Coachline helps a Learner improve practical English while working normally
with a Coding Agent. On an Eligible Prompt, the Coding Agent may show one short
Coaching Line before beginning the requested coding work. The same displayed
Learning Focus is stored as structured learning material for later review in a
simple responsive web app.

The product must preserve the normal coding workflow:

1. The Learner submits a coding request.
2. Coachline shows at most one brief Coaching Line.
3. The Coding Agent proceeds without asking the Learner to confirm the
   correction.
4. If the line has learning value, the Coding Agent records exactly that
   Learning Focus.
5. The Learner can later review the item on PC, laptop, phone, or tablet.

Coachline is not a general English course. It turns authentic English used
during software work into a small, personal Learning Library.

## 2. Product principles

1. **Coding remains primary.** Coaching must not interrupt, gate, or replace
   the requested work.
2. **One useful point beats a full lesson.** A Coaching Turn shows at most one
   Learning Focus.
3. **Vocabulary comes first.** Useful vocabulary, established Technical Terms,
   spelling, and word choice have priority over cosmetic grammar corrections.
4. **Teach from real work.** Stored material must be derived from a prompt the
   Learner actually wrote.
5. **Explain later.** The Coding Agent displays only a short Coaching Line;
   Vietnamese explanations and English examples belong in the web app.
6. **Collect only visible learning.** The system never stores additional
   Language Issues that were not shown to the Learner.
7. **Minimize private data.** Store the smallest useful Learning Excerpt, not
   the full prompt, source code, logs, or conversation.
8. **Use one shared behavior contract.** Codex, Claude Code, and OpenCode may
   need different adapters, but must produce the same product experience.
9. **Account-owned by default.** Public GitHub signup is enabled behind a
   rollout flag, while every row remains owned by one Learner Account.
10. **Prefer a small system.** The MVP has no background AI worker, message
    queue, semantic deduplication, or spaced-repetition engine.

## 3. MVP scope

### 3.1 Included

- Codex Desktop and Codex CLI.
- Claude Code CLI.
- OpenCode CLI/TUI.
- `off`, `on`, and `always` Coaching Modes.
- `vocabulary`, `balanced`, and `full` Coaching Depths.
- Conversation-scoped `/coachline` commands.
- One Coaching Line before coding work.
- Vocabulary, grammar, and Technical Concept Learning Items.
- Hosted Remote MCP ingestion over HTTPS.
- Public GitHub sign-in with automatic account provisioning.
- One independently revocable Agent Token per installation or device.
- Browser-approved CLI device pairing without manual token copying.
- A public npm package named `@coachline/cli`.
- A free beta quota of 1,000 MCP write calls per learner per month and five
  active devices per learner.
- A responsive, installable Web/PWA.
- Recent Learning list, category filters, item detail, and simple Flashcards.
- Exact-match aggregation, Delete, and `Not useful`.
- A CLI installer with global or project installation scope.

### 3.2 Explicitly excluded

- Teams, organizations, social learning, or payments.
- Cursor, GitHub Copilot, Windsurf, and other IDE-specific integrations.
- Native mobile applications.
- Full-prompt, source-code, terminal-log, or conversation storage.
- Full Vietnamese-to-English translation unless the Learner explicitly asks
  for translation as the coding-agent task.
- Server-side AI enrichment or a second Model call.
- Semantic or AI-based deduplication.
- Spaced repetition, due dates, Recall Ratings, streaks, gamification, or
  adaptive study plans.
- Offline ingestion queues and offline access to private learning data.
- Native MCP OAuth that does not use the Coachline CLI pairing flow.
- Guaranteed enforcement when a Coding Agent or Model ignores injected
  instructions. The integrations strongly enforce the contract but cannot
  promise absolute Model compliance.

## 4. Learner experience

### 4.1 Eligible Prompt

An Eligible Prompt is a Learner-authored request or question related to
software work.

The following are not Eligible Prompts:

- `/coachline` commands;
- bare confirmations such as `ok`, `yes`, `continue`, or approval responses;
- pasted code or logs without a Learner-authored instruction;
- automated messages, tool output, and Coding Agent output.

If classification is uncertain, the integration should prefer continuing the
coding workflow without coaching.

### 4.2 Response order

For every Eligible Prompt:

1. Resolve the active Coaching Mode and Coaching Depth.
2. Select zero or one Learning Focus.
3. If required by the active mode, render exactly one Coaching Line as the
   first Learner-visible response.
4. If that line contains a Learning Focus, call the Remote MCP recording tool
   with the structured Learning Event.
5. Begin or continue the requested coding work without requesting
   confirmation.

The MCP call has a two-second client timeout. A timeout or recording failure
must never prevent step 5.

### 4.3 Coaching Line format

A Coaching Line:

- occupies one short line whenever the host UI permits;
- contains no grammar lesson or Vietnamese explanation;
- uses exactly one leading icon;
- does not use a `Coach:` prefix;
- does not ask a question or require confirmation.

Templates:

| Focus | Icon | Preferred template |
|---|---:|---|
| Spelling or word choice | 🔤 | `🔤 "wrong" → "better"` |
| New phrase or Technical Term | 💡 | `💡 Suggested term: "asynchronous processing"` |
| Grammar or sentence rewrite | ✍️ | `✍️ You mean: "Corrected sentence."` |
| No issue in `always` mode | ✅ | `✅ Your English looks natural.` |

Example:

```text
Learner:
Lets fix the bug that happen in the landing page, the button in the header
not working, and when i click, it not show a dropdown

Coachline:
✍️ You mean: "Let's fix the bug on the landing page: the header button
doesn't work, and clicking it doesn't show the dropdown."

Coding Agent:
[Begins investigating and fixing the bug.]
```

### 4.4 Learning Focus selection

The Coding Agent selects one highest-value focus using this priority:

1. A useful established Technical Term for an idea the Learner is trying to
   describe.
2. A spelling or word-choice error that could be repeated in future work.
3. A grammar or sentence-structure issue that harms clarity.
4. A naturalness improvement, only when `full` depth permits it.

Do not correct harmless style differences. Do not select an issue merely to
produce output in `on` mode.

For a Mixed-Language Prompt, prefer converting one Vietnamese phrase into
useful English vocabulary or a Technical Term. For a Vietnamese Prompt, suggest
at most one useful English term; do not translate the entire prompt unless
translation was explicitly requested.

### 4.5 Coaching Mode

| Mode | Coaching Line | Learning Event |
|---|---|---|
| `off` | Never | Never |
| `on` | Only when a useful Learning Focus exists | Exactly one when shown |
| `always` | Every Eligible Prompt | Only when a useful Learning Focus exists |

In `always` mode, an Eligible Prompt without a useful issue displays
`✅ Your English looks natural.` and creates no Learning Event.

### 4.6 Coaching Depth

| Depth | Behavior |
|---|---|
| `vocabulary` | Spelling, word choice, useful phrases, and Technical Terms only |
| `balanced` | Vocabulary first; grammar or a sentence rewrite when it has clear learning value |
| `full` | May rewrite a complete sentence for correctness and naturalness |

`on` and `balanced` are the Learner Account defaults.

### 4.7 Conversation commands

```text
/coachline off
/coachline on
/coachline always
/coachline depth vocabulary
/coachline depth balanced
/coachline depth full
/coachline status
/coachline reset
```

- Mode and depth commands affect only the current conversation.
- `status` displays the effective mode and depth without creating a Learning
  Event.
- `reset` returns the conversation to the Learner Account defaults loaded at
  session start.
- Changing defaults in the web app affects new Coding Agent sessions, not
  already-open conversations.

## 5. Web learning experience

### 5.1 Routes

| Route | Purpose |
|---|---|
| `/login` | GitHub sign-in |
| `/library` | Reverse-chronological Recent Learning list |
| `/library/[id]` | Learning Item detail |
| `/flashcards` | Basic front-and-back review |
| `/settings` | Default Coaching Mode and Coaching Depth |
| `/settings/tokens` | Create, name, view, and revoke Agent Tokens |
| `/setup` | Installation instructions and Remote MCP URL |

### 5.2 Learning Library

The main screen is `Recent Learning`, ordered by `last_seen_at` descending. It
supports four filters:

- All
- Vocabulary
- Grammar
- Technical Concepts

Each card shows:

- category icon;
- latest Learning Excerpt;
- correction or suggestion;
- short Vietnamese explanation;
- English example;
- encounter count;
- most recent timestamp.

Item detail additionally shows first-seen time and, for a Technical Concept:

- **Meaning:** concise Vietnamese meaning;
- **When to use:** concise Vietnamese application guidance;
- **Example:** one realistic English software-development example.

The MVP intentionally omits long academic articles and unrelated concept
sections.

### 5.3 Flashcards

Flashcards are generated directly from active Learning Items:

- Vocabulary/grammar front: Learning Excerpt.
- Vocabulary/grammar back: correction or suggestion, explanation, and example.
- Technical Concept front: Technical Term.
- Technical Concept back: meaning, when to use, and example.

Controls are only Previous, Reveal, Next, and Shuffle. No review result is
recorded.

### 5.4 Item actions

**Delete**

- permanently removes the Learning Item and its Learning Events;
- allows the same correction or suggestion to appear again later.

**Not useful**

- requires confirmation;
- removes the item from the Learning Library;
- deletes its Learning Events and explanatory payload;
- retains only the Learner Account-owned category and normalized-key hash
  required to block future exact matches;
- is not reversible in the MVP.

## 6. System architecture

```mermaid
flowchart LR
    L["Learner"]
    A["Coding Agent<br/>Codex / Claude Code / OpenCode"]
    I["Agent-specific adapter<br/>hook + contract + MCP config"]
    W["Next.js application<br/>Web/PWA + HTTP + stateless MCP"]
    S["Supabase<br/>PostgreSQL + GitHub Auth + RLS"]

    L -->|"Eligible Prompt"| A
    I -->|"inject policy and session context"| A
    A -->|"Coaching Line, then coding work"| L
    A -->|"record_learning_event<br/>Bearer Agent Token"| W
    I -->|"GET /api/integration/context"| W
    L -->|"review and settings"| W
    W --> S
```

Deployment consists of one Next.js application and one managed Supabase
project. There is no separate API service, worker, queue, or local MCP process.

## 7. Module design

The implementation uses a small number of deep modules. Host-specific behavior
is placed behind adapters instead of leaking into the product core.

### 7.1 Shared Contracts module

Owns versioned TypeScript and Zod schemas for:

- Coaching Mode and Coaching Depth;
- session context;
- Learning Event input;
- MCP receipt;
- Learning Item view models.

It contains no host configuration or database access.

### 7.2 Coaching Policy module

Owns the shared instructions that define:

- Eligible Prompts;
- selection priority;
- icons and line templates;
- mode/depth behavior;
- privacy constraints;
- the rule that visible feedback and stored feedback are identical.

It exposes one versioned policy artifact consumed by every adapter.

### 7.3 Integration module

Owns the stable interface for installing and managing a Coding Agent adapter:

```ts
interface AgentAdapter {
  detect(): Promise<DetectionResult>;
  install(options: InstallOptions): Promise<InstallReceipt>;
  status(scope: InstallScope): Promise<AdapterStatus>;
  update(options: InstallOptions): Promise<InstallReceipt>;
  uninstall(scope: InstallScope): Promise<void>;
}
```

Codex, Claude Code, and OpenCode are separate implementations behind this
interface. Each adapter owns host-specific paths, file formats, hook events,
and MCP configuration.

### 7.4 Session Context module

Resolves a valid Agent Token to a Learner Account and returns the current
defaults, policy version, and suppression hashes. It never returns Learning
Library content.

### 7.5 Learning Ingestion module

Exposes one deep operation:

```ts
recordLearningEvent(
  principal: AgentPrincipal,
  input: LearningEventInput,
): Promise<LearningEventReceipt>;
```

The module owns validation, redaction checks, idempotency, normalization,
suppression, exact aggregation, and transactional persistence.

### 7.6 Learning Library module

Owns Learner Account-scoped queries and mutations for listing, viewing,
deleting, and suppressing Learning Items. It does not know which Coding Agent
produced an item.

### 7.7 Installer module

Owns CLI interaction, adapter selection, scope selection, manifest tracking,
safe config edits, and rollback. It delegates host details to `AgentAdapter`.

## 8. External interfaces

### 8.1 Session context endpoint

```http
GET /api/integration/context
Authorization: Bearer <Agent Token>
```

Successful response:

```json
{
  "schemaVersion": 1,
  "policyVersion": "1.0.0",
  "mode": "on",
  "depth": "balanced",
  "suppressedKeyHashes": []
}
```

The adapter fetches this once when a Coding Agent session starts. The server is
the final suppression authority when an event is recorded.

### 8.2 Remote MCP endpoint

```http
POST /api/mcp
Authorization: Bearer <Agent Token>
```

The stateless MCP server exposes one tool:

```text
record_learning_event
```

No tool is provided for reading the Learning Library, changing Learner Account
settings, or deleting data.

### 8.3 Learning Event contract

```ts
type AgentKind = "codex" | "claude_code" | "opencode";
type CoachingDepth = "vocabulary" | "balanced" | "full";
type LearningCategory = "vocabulary" | "grammar" | "technical_concept";
type LearningFocusType =
  | "spelling"
  | "word_choice"
  | "new_phrase"
  | "grammar"
  | "sentence_rewrite"
  | "technical_term";

type LearningEventInput = {
  schemaVersion: 1;
  idempotencyKey: string;
  agentKind: AgentKind;
  coachingDepth: CoachingDepth;
  category: LearningCategory;
  focusType: LearningFocusType;
  sourceExcerpt: string;
  displayedLine: string;
  answer: string;
  explanationVi: string;
  exampleEn: string;
  technicalConcept?: {
    term: string;
    meaningVi: string;
    whenToUseVi: string;
  };
};

type LearningEventReceipt = {
  accepted: boolean;
  itemId?: string;
  duplicate?: boolean;
  suppressed?: boolean;
};
```

Rules:

- `sourceExcerpt`, `displayedLine`, `answer`, and `exampleEn`: maximum 500
  Unicode characters each.
- `explanationVi`, `meaningVi`, and `whenToUseVi`: maximum 1,000 Unicode
  characters each.
- `technicalConcept` is required only for `technical_concept`.
- `displayedLine` must use the icon allowed for its focus type.
- `answer` is the corrected word, phrase, sentence, or Technical Term shown in
  `displayedLine`.
- The server derives Learner Account ownership from the Agent Token. No
  Learner Account ID is accepted from the Coding Agent.
- One `idempotencyKey` may be accepted only once per Learner Account.
- Unknown schema versions and unknown enum values are rejected.

## 9. Persistence model

### 9.1 Tables

**`learner_profiles`**

- `id` references the Supabase Auth identity;
- stable GitHub identity metadata;
- timestamps.

**`learner_preferences`**

- `learner_id` primary/foreign key;
- `coaching_mode`;
- `coaching_depth`;
- timestamps.

**`agent_tokens`**

- `id`, `learner_id`, and human-readable `name`;
- `token_hash` and non-secret display hint;
- scopes: `context:read` and `learning:write`;
- `last_used_at`, `expires_at` nullable, `revoked_at`, timestamps.

**`learning_items`**

- `id`, `learner_id`, `category`, `focus_type`;
- `normalized_key_hash`;
- latest `source_excerpt`, `displayed_line`, and `answer`;
- `explanation_vi`, `example_en`;
- optional Technical Concept fields;
- `encounter_count`, `first_seen_at`, `last_seen_at`;
- `status`: `active` or `suppressed`;
- timestamps.

**`learning_events`**

- `id`, `learner_id`, `learning_item_id`;
- `idempotency_key`, `agent_kind`, `coaching_depth`;
- `source_excerpt` and `displayed_line`;
- `created_at`.

### 9.2 Ownership and constraints

- Every domain row is owned by exactly one `learner_id`.
- Browser queries are protected by Supabase Row Level Security.
- The server service-role credential is never sent to a browser or Coding
  Agent.
- `agent_tokens.token_hash` is unique.
- `(learner_id, idempotency_key)` is unique for Learning Events.
- `(learner_id, category, normalized_key_hash)` is unique for Learning Items.
- Aggregating an event and incrementing `encounter_count` occurs in one
  transaction.

### 9.3 Exact normalization

The server builds a canonical key by applying Unicode NFKC normalization,
trimming, collapsing whitespace, and lowercasing. It does not paraphrase,
stem, translate, or use embeddings.

- Vocabulary/grammar key:
  `category + normalized(sourceExcerpt) + normalized(answer)`.
- Technical Concept key:
  `category + normalized(technicalConcept.term)`.

The canonical key is stored only as a SHA-256 hash. This supports exact
aggregation and suppression without retaining suppressed content.

## 10. Authentication and security

### 10.1 Web authentication

- Use Supabase Auth with GitHub OAuth.
- Allow any valid GitHub identity when `PUBLIC_SIGNUP_ENABLED=true`.
- When the flag is false, existing profiles may sign in but new profiles are
  rejected after OAuth exchange.
- Create the learner profile and default preferences idempotently on first
  successful sign-in.
- Preserve only relative internal `returnTo` paths through OAuth.

### 10.2 Agent Tokens

- Generate 32 cryptographically random bytes and encode as a `cln_`-prefixed
  base64url token.
- Show the complete token once at creation.
- Store only its SHA-256 hash and a safe display hint.
- Accept tokens only over HTTPS.
- Allow each token to be named and revoked independently.
- Associate each token with an installation ID, device name, and agent kinds.
- Reconnecting the same installation revokes its previous active token.
- Limit each learner to five active tokens.
- Update `last_used_at` without exposing learning data.
- Apply an initial limit of 60 MCP writes per minute per token.
- Apply a limit of 1,000 MCP write calls per learner per UTC calendar month.
- Return `429` with a reset time when either quota is exceeded.

### 10.3 Data minimization

The ingestion module rejects:

- full prompts disguised as excerpts;
- fenced code blocks;
- obvious private keys, access tokens, passwords, or high-confidence secrets;
- internal URLs and unrelated log dumps.

Application logs must not include request bodies, Learning Excerpts,
Coaching Lines, answers, explanations, tokens, or OAuth credentials. Metadata
logs may include request ID, token record ID, status, duration, and error code.

The PWA shell may be cached, but authenticated API responses and Learning
Library content must use `no-store` and must not be available offline.

## 11. Failure behavior

- An MCP call has a two-second client timeout.
- A recording failure never blocks or cancels coding work.
- Show at most one concise save warning per Coding Agent session.
- Do not retry continuously and do not write an offline queue.
- Repeated calls with the same idempotency key return the original receipt.
- Invalid or suppressed events return a structured receipt/error and do not
  create partial rows.
- Revoked Agent Tokens fail immediately with `401`.
- Rate-limited calls return `429` and still do not block coding work.

## 12. CLI installer

The primary command is:

```text
npx @coachline/cli connect
```

Supported commands:

```text
npx @coachline/cli connect
npx @coachline/cli setup --url https://your-domain.example/api/mcp --token cln_...
npx @coachline/cli status
npx @coachline/cli update
npx @coachline/cli uninstall
```

`connect`:

1. Detects installed/supported Coding Agents.
2. Creates a short-lived device pairing.
3. Opens a browser for GitHub sign-in and explicit device approval.
4. Polls for a one-time Agent Token exchange.
5. Installs the shared Coaching Policy.
6. Installs the host-specific prompt hook or equivalent integration.
7. Adds the Remote MCP configuration.
8. Runs a read-only status check and prints a test prompt.

Safety requirements:

- Preserve unrelated existing config.
- Parse and merge structured config instead of replacing whole files.
- Record every Coachline-owned change in an installation manifest.
- Create a recoverable backup before modifying an existing file.
- `update` changes only Coachline-owned artifacts.
- `uninstall` removes only artifacts recorded in the manifest and restores
  safely mergeable previous values.
- Never print a full Agent Token after setup.

Development may use manual adapter installation, but the public beta is not
complete until all three agents can be connected and removed through this CLI.

## 13. Repository and technology choices

Use a pnpm workspace without Turborepo initially:

```text
apps/
  web/                         Next.js App Router application
packages/
  contracts/                   TypeScript types and Zod schemas
  coaching-policy/             Shared versioned agent contract
  integrations/
    codex/
    claude-code/
    opencode/
  installer/                   @coachline/cli
supabase/
  migrations/
  seed.sql
docs/
  adr/
CONTEXT.md
SPEC.md
```

Primary stack:

- TypeScript with strict compiler settings.
- Next.js App Router for Web/PWA, Route Handlers, auth callbacks, HTTP
  endpoints, and stateless MCP.
- Official MCP TypeScript SDK.
- Supabase managed PostgreSQL, GitHub Auth, and Row Level Security.
- Zod at every external boundary.
- pnpm workspaces.
- Vitest for unit and integration tests.
- Playwright for web end-to-end tests.

Avoid adding a monorepo build orchestrator, ORM, background job framework,
cache server, analytics platform, or component library until a measured need
appears. SQL migrations and a thin typed data-access layer are sufficient for
the personal MVP.

## 14. Deployment

- Deploy the Next.js application to Vercel.
- Use one managed Supabase project in the geographically nearest practical
  region.
- Keep the web app and database region aligned where possible.
- Store secrets in deployment environment variables.
- Run database migrations in CI or as an explicit release step.
- Expose `/api/health` without private data.
- Keep `/api/mcp` stateless so any application instance may handle a request.

Required environment values:

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
PUBLIC_SIGNUP_ENABLED
PAIRING_HMAC_SECRET
APP_BASE_URL
```

The personal deployment should use a stable HTTPS domain because every Coding
Agent installation stores its Remote MCP URL.

## 15. Quality requirements

### 15.1 Functional acceptance criteria

1. In default `on` + `balanced`, a useful vocabulary or grammar issue produces
   one Coaching Line, one Learning Event, and then normal coding work.
2. A natural prompt in `on` mode produces no line and no event.
3. A natural prompt in `always` mode produces the ✅ line and no event.
4. `off` produces neither coaching nor collection.
5. A Vietnamese or mixed-language prompt may create one useful English term
   without a full translation.
6. A Coaching Turn never stores more than its one displayed Learning Focus.
7. Exact repeat events increment one Learning Item and keep separate
   idempotent Learning Events.
8. `Not useful` blocks a future exact match and removes learning content.
9. Delete allows the same suggestion to reappear later.
10. Revoking one Agent Token does not revoke other installations.
11. An MCP failure shows at most one warning per session and coding continues.
12. The Learning Library is usable at 360 px width and on desktop.
13. A new GitHub user can sign in without manual allowlisting when public signup
    is enabled.
14. A new user can connect a detected agent with one browser-approved CLI flow.
15. The CLI can install, report status, update, and uninstall each supported
    agent without overwriting unrelated configuration.
16. A learner cannot read another learner's library, tokens, preferences, or
    events.
17. Monthly and per-token limits protect the free beta from uncontrolled MCP
    writes.

### 15.2 Test matrix

Unit tests:

- Zod contracts and schema-version rejection;
- normalization and normalized-key hashing;
- focus-type/icon validation;
- idempotency;
- suppression and exact aggregation;
- token hashing, revocation, and scopes;
- Eligible Prompt exclusions and command parsing.

Integration tests:

- MCP request through token verification to committed database rows;
- duplicate and suppressed event transactions;
- RLS isolation;
- public GitHub signup and account provisioning;
- pairing approval and one-time token exchange;
- monthly and per-token write quotas;
- preference and token mutations.

End-to-end tests:

- sign in, browse filters, view detail, use Flashcards;
- change defaults;
- create and revoke an Agent Token;
- delete and mark an item `Not useful`;
- mobile layout.

Adapter smoke tests:

- policy injection occurs before an Eligible Prompt;
- commands override only the current conversation;
- Coaching Line precedes coding work;
- save failure does not stop the task;
- install/uninstall preserves a fixture containing pre-existing host config.

### 15.3 Performance targets

- Session context response: p95 under 500 ms from the deployment region.
- Successful MCP ingestion: p95 under 1 second.
- MCP client timeout: 2 seconds.
- Library first useful render: under 2.5 seconds on a typical mobile connection.

These are targets for the personal MVP, not contractual service-level
agreements.

## 16. Implementation sequence

### Slice 1 — Foundation

- Initialize pnpm workspace and strict TypeScript.
- Create shared contracts and Coaching Policy.
- Create Supabase schema, migrations, RLS, public GitHub Auth, and pairing
  records.
- Add unit tests for contracts, normalization, and security rules.

### Slice 2 — Personal Learning Library

- Build settings and Agent Token management.
- Build Learning Library, detail, actions, and Flashcards.
- Seed representative vocabulary, grammar, and Technical Concept items.
- Verify responsive layouts.

### Slice 3 — First complete coding loop

- Implement session context and stateless MCP endpoints.
- Implement idempotent Learning Ingestion.
- Implement the Codex adapter first.
- Verify prompt → Coaching Line → stored item → web review end to end.

### Slice 4 — Multi-agent release

- Implement Claude Code and OpenCode adapters against the same contracts.
- Build the installer CLI and safe manifests.
- Run the shared adapter smoke-test suite on all three agents.

### Slice 5 — Private deployment and hardening

- Deploy Next.js and Supabase.
- Configure stable HTTPS domain, GitHub OAuth, public signup flag, and pairing
  HMAC secret.
- Publish `@coachline/cli` through npm Trusted Publishing.
- Run privacy, auth, pairing, RLS, quota, token-revocation, mobile, and
  uninstall checks.
- Keep the public signup flag as an emergency kill switch for new accounts.

## 17. MVP release gate

The MVP is complete when:

- all functional acceptance criteria pass;
- Codex, Claude Code, and OpenCode share the same visible behavior;
- the CLI installs and cleanly uninstalls every supported adapter;
- the Learner can use one GitHub account across devices;
- the Learning Library contains only minimal structured excerpts;
- no background AI, queue, semantic deduplication, or review scheduler is
  required to operate the product;
- at least one week of personal daily use produces no workflow-blocking
  failures or privacy surprises.

Public/community development should be considered only after personal usage
demonstrates that the Coaching Line is consistently useful, does not become
annoying, and creates Learning Items the Learner actually reviews.

## 18. Source of truth

- This file defines MVP product and implementation behavior.
- [CONTEXT.md](CONTEXT.md) defines the domain vocabulary.
- Files under [docs/adr](docs/adr) explain the small number of durable
  architectural decisions and their tradeoffs.
- If these documents conflict, resolve the conflict explicitly and update all
  affected documents in the same change.
