import { authenticateAgentRequest, jsonError } from "../../../../lib/api";
import { revokeAgentToken } from "../../../../lib/store";

export async function DELETE(request: Request) {
  const principal = await authenticateAgentRequest(request);
  if (!principal) return jsonError("Valid Agent Token required.", 401);
  const revoked = await revokeAgentToken(principal.learnerId, principal.tokenId);
  return Response.json({ revoked }, { status: revoked ? 200 : 404, headers: { "cache-control": "no-store" } });
}
