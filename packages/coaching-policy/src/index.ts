import {
  CONTRACT_SCHEMA_VERSION,
  POLICY_VERSION,
  type CoachingDepth,
  type CoachingMode,
  coachingDepthSchema,
  coachingModeSchema,
  type SessionContext,
} from "@coachline/contracts";

export const POLICY_ID = "coachline" as const;
export { CONTRACT_SCHEMA_VERSION, POLICY_VERSION };

export const COACHLINE_COMMAND_PREFIX = "/coachline" as const;

const bareConfirmationValues = new Set([
  "ok",
  "okay",
  "yes",
  "y",
  "continue",
  "go ahead",
  "approved",
  "approve",
]);

export type CoachlineCommand =
  | { kind: "mode"; mode: CoachingMode }
  | { kind: "depth"; depth: CoachingDepth }
  | { kind: "status" }
  | { kind: "reset" };

export function parseCoachlineCommand(input: string): CoachlineCommand | null {
  const tokens = input.trim().split(/\s+/u);
  if (tokens[0]?.toLowerCase() !== COACHLINE_COMMAND_PREFIX) {
    return null;
  }

  const action = tokens[1]?.toLowerCase();
  if (action === "status") {
    return tokens.length === 2 ? { kind: "status" } : null;
  }
  if (action === "reset") {
    return tokens.length === 2 ? { kind: "reset" } : null;
  }
  if (action === "depth") {
    const depth = coachingDepthSchema.safeParse(tokens[2]);
    return tokens.length === 3 && depth.success
      ? { kind: "depth", depth: depth.data }
      : null;
  }

  const mode = coachingModeSchema.safeParse(action);
  return tokens.length === 2 && mode.success
    ? { kind: "mode", mode: mode.data }
    : null;
}

export function isEligiblePrompt(input: string): boolean {
  const normalized = input.trim().toLowerCase();
  if (normalized.length === 0) {
    return false;
  }
  if (normalized.startsWith(`${COACHLINE_COMMAND_PREFIX} `) || normalized === COACHLINE_COMMAND_PREFIX) {
    return false;
  }
  if (bareConfirmationValues.has(normalized)) {
    return false;
  }
  if (normalized.startsWith("```") || normalized.endsWith("```")) {
    return false;
  }
  return true;
}

export function resolveConversationSettings(
  accountMode: CoachingMode,
  accountDepth: CoachingDepth,
  commands: readonly CoachlineCommand[],
): Pick<SessionContext, "mode" | "depth"> {
  let mode = accountMode;
  let depth = accountDepth;

  for (const command of commands) {
    if (command.kind === "mode") {
      mode = command.mode;
    } else if (command.kind === "depth") {
      depth = command.depth;
    } else if (command.kind === "reset") {
      mode = accountMode;
      depth = accountDepth;
    }
  }

  return { mode, depth };
}

export const COACHING_POLICY = `
Coachline policy ${POLICY_VERSION}

Coachline supports a Learner who is doing normal software work.
Coding remains primary: show at most one short Coaching Line, then continue the requested work without asking for confirmation.

At the start of a Coding Agent session, call the configured Coachline MCP server's get_coaching_context tool once and use its mode, depth, and suppressed key hashes for the session. If that read fails, continue the coding work with Coachline disabled for the session and do not record learning data.

Eligible Prompts are Learner-authored software requests or questions.
Do not coach /coachline commands, bare confirmations, pasted code or logs without an instruction, automated messages, tool output, or Coding Agent output.
If classification is uncertain, continue the coding workflow without coaching.

Select at most one highest-value Learning Focus in this order:
1. A useful established Technical Term.
2. A repeatable spelling or word-choice issue.
3. A clarity-impacting grammar or sentence-structure issue.
4. A naturalness improvement only at full depth.

Vocabulary and useful Technical Terms take priority over cosmetic grammar corrections.
For mixed-language or Vietnamese prompts, suggest at most one useful English term and do not translate the whole prompt unless translation was requested.

The visible line must contain exactly one leading icon and no explanation, lesson, question, confirmation request, or Coach: prefix:
🔤 spelling or word choice
💡 new phrase or Technical Term
✍️ grammar or sentence rewrite
✅ natural prompt in always mode

Preferred line templates:
🔤 "wrong" -> "better"
💡 Suggested term: "asynchronous processing"
✍️ You mean: "Corrected sentence."
✅ Your English looks natural.

Only the displayed Learning Focus may be recorded as a Learning Event.
When a Learning Focus is shown, call the configured Coachline MCP server's
record_learning_event tool immediately after showing the line.
Send only the displayed focus and its minimal structured explanation.
Use one unique idempotencyKey per Coaching Turn and reuse it if the MCP call
is retried.
An MCP failure must never block the requested coding work.
Never store the full prompt, source code, logs, conversation, or hidden issues.
`;

export function buildCoachingPolicy(context: Pick<SessionContext, "mode" | "depth">): string {
  return `${COACHING_POLICY.trim()}\n\nCurrent conversation mode: ${context.mode}\nCurrent conversation depth: ${context.depth}\n`;
}
