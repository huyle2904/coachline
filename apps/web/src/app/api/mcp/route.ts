import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { learningEventInputShape, type LearningEventInput } from "@coachline/contracts";
import { POLICY_VERSION } from "@coachline/coaching-policy";
import { recordLearningEvent } from "@coachline/learning-core";
import { authenticateAgentRequest, consumeAgentWriteRateLimit, getRepository, jsonError } from "../../../lib/api";
import { getSessionContext } from "../../../lib/store";

function learningWriteCallCount(payload: unknown): number {
  const messages = Array.isArray(payload) ? payload : [payload];
  return messages.filter((message) => {
    if (typeof message !== "object" || message === null || Array.isArray(message)) return false;
    const candidate = message as { method?: unknown; params?: { name?: unknown } };
    return candidate.method === "tools/call" && candidate.params?.name === "record_learning_event";
  }).length;
}

export async function POST(request: Request) {
  const principal = await authenticateAgentRequest(request);
  if (!principal) return jsonError("Valid Agent Token required.", 401);
  if (!principal.scopes.includes("context:read") && !principal.scopes.includes("learning:write")) return jsonError("Token lacks a Coachline scope.", 403);
  const payload = await request.clone().json().catch(() => null);
  for (let index = 0; index < learningWriteCallCount(payload); index += 1) {
    const limit = await consumeAgentWriteRateLimit(principal.tokenId);
    if (!limit.allowed) {
      const message = limit.reason === "monthly_quota" ? "Monthly learning write quota exceeded." : "MCP write rate limit exceeded.";
      return Response.json({ error: message, reason: limit.reason }, { status: 429, headers: { "cache-control": "no-store", "retry-after": String(limit.retryAfterSeconds) } });
    }
  }

  const server = new McpServer({ name: "coachline", version: POLICY_VERSION });
  server.registerTool(
    "get_coaching_context",
    {
      description: "Read the current Coachline mode, depth and suppressed learning keys for this account.",
      inputSchema: {},
    },
    async () => {
      if (!principal.scopes.includes("context:read")) {
        return { isError: true, content: [{ type: "text", text: "Token lacks context:read scope." }] };
      }
      const context = await getSessionContext(principal.learnerId);
      return { structuredContent: context, content: [{ type: "text", text: JSON.stringify(context) }] };
    },
  );
  server.registerTool(
    "record_learning_event",
    {
      description: "Record the one Learning Focus that was shown to the Learner.",
      inputSchema: learningEventInputShape,
    },
    async (input) => {
      const outcome = await recordLearningEvent(principal, input as LearningEventInput, getRepository(principal.learnerId));
      const text = JSON.stringify(outcome.receipt);
      return {
        isError: Boolean(outcome.failure && !["duplicate", "suppressed"].includes(outcome.failure)),
        content: [{ type: "text", text }],
        structuredContent: outcome.receipt,
      };
    },
  );

  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
  await server.connect(transport);
  const response = await transport.handleRequest(request);
  const headers = new Headers(response.headers);
  headers.set("cache-control", "no-store");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
