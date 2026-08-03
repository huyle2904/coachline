import { hashAgentToken, isAgentTokenFormat } from "@coachline/learning-core";
import type { AgentPrincipal } from "@coachline/contracts";
import { DEMO_LEARNER_ID, DEMO_TOKEN_ID } from "./auth";
import { consumeAgentWriteRateLimit as consumeStoreAgentWriteRateLimit, findAgentToken, getLearningRepository, touchAgentToken } from "./store";
import { isDemoMode } from "./supabase";

export function jsonError(message: string, status = 400): Response {
  return Response.json({ error: message }, { status, headers: { "cache-control": "no-store" } });
}

export const consumeAgentWriteRateLimit = consumeStoreAgentWriteRateLimit;

export async function authenticateAgentRequest(request: Request): Promise<AgentPrincipal | null> {
  const header = request.headers.get("authorization");
  const demoMode = isDemoMode();
  if (demoMode && !header) {
    return { learnerId: DEMO_LEARNER_ID, tokenId: DEMO_TOKEN_ID, scopes: ["context:read", "learning:write"] };
  }
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  if (!token) return null;
  if (demoMode && isAgentTokenFormat(token)) return { learnerId: DEMO_LEARNER_ID, tokenId: DEMO_TOKEN_ID, scopes: ["context:read", "learning:write"] };
  const record = await findAgentToken(hashAgentToken(token));
  if (!record) return null;
  await touchAgentToken(record.id);
  return { learnerId: record.learnerId, tokenId: record.id, scopes: [...record.scopes] };
}

export function getRepository(learnerId?: string) {
  return getLearningRepository(learnerId);
}
