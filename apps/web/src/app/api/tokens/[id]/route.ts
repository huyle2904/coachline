import { getLearnerSession } from "../../../../lib/auth";
import { jsonError } from "../../../../lib/api";
import { revokeAgentToken } from "../../../../lib/store";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getLearnerSession();
  if (!session) return jsonError("Authentication required.", 401);
  const { id } = await context.params;
  const revoked = await revokeAgentToken(session.learnerId, id);
  return revoked ? Response.json({ ok: true }, { headers: { "cache-control": "no-store" } }) : jsonError("Token not found.", 404);
}
