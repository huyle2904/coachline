import { jsonError } from "../../../lib/api";
import { startAgentPairing } from "../../../lib/pairing";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { installationId?: unknown; deviceName?: unknown; agentKinds?: unknown; scope?: unknown } | null;
  if (!body || typeof body.installationId !== "string" || typeof body.deviceName !== "string" || !Array.isArray(body.agentKinds) || typeof body.scope !== "string") {
    return jsonError("Invalid pairing request.");
  }
  try {
    const result = await startAgentPairing(request, {
      installationId: body.installationId,
      deviceName: body.deviceName,
      agentKinds: body.agentKinds as never,
      scope: body.scope as never,
    });
    return Response.json(result, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start pairing.";
    const status = message.toLowerCase().includes("too many") ? 429 : 400;
    return jsonError(message, status);
  }
}
