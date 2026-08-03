import { sessionContextSchema } from "@coachline/contracts";
import { authenticateAgentRequest, jsonError } from "../../../../lib/api";
import { getSessionContext } from "../../../../lib/store";

export async function GET(request: Request) {
  const principal = await authenticateAgentRequest(request);
  if (!principal) return jsonError("Valid Agent Token required.", 401);
  if (!principal.scopes.includes("context:read")) return jsonError("Token lacks context:read scope.", 403);
  const context = await getSessionContext(principal.learnerId);
  return Response.json(sessionContextSchema.parse(context), { headers: { "cache-control": "no-store" } });
}
