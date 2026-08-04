import { getLearnerSession } from "../../../lib/auth";
import { jsonError } from "../../../lib/api";
import { createAgentToken, listAgentTokens } from "../../../lib/store";

export async function GET() {
  const session = await getLearnerSession();
  if (!session) return jsonError("Authentication required.", 401);
  return Response.json({ tokens: await listAgentTokens(session.learnerId) }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const session = await getLearnerSession();
  if (!session) return jsonError("Authentication required.", 401);
  const body = (await request.json().catch(() => null)) as { name?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (name.length < 1 || name.length > 100) return jsonError("Token name must be between 1 and 100 characters.");
  try {
    const created = await createAgentToken(session.learnerId, name);
    return Response.json(created, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create token.";
    return jsonError(message, message.includes("Maximum active") ? 429 : 500);
  }
}
