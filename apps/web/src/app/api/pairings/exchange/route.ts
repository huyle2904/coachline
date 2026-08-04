import { jsonError } from "../../../../lib/api";
import { exchangeAgentPairing } from "../../../../lib/pairing";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { deviceCode?: unknown } | null;
  if (!body || typeof body.deviceCode !== "string") return jsonError("deviceCode is required.");
  try {
    const result = await exchangeAgentPairing(body.deviceCode);
    if (result.status === "pending") return Response.json({ status: result.status }, { status: 202, headers: { "cache-control": "no-store" } });
    if (result.status === "denied") return jsonError("Pairing was denied.", 403);
    if (result.status === "expired") return jsonError("Pairing expired.", 410);
    if (result.status === "consumed") return jsonError("Pairing has already been used.", 409);
    if (result.status === "token_quota") return jsonError("Maximum active device count reached.", 429);
    if (result.status === "invalid") return jsonError("Invalid pairing code.", 404);
    return Response.json({ status: "issued", token: result.token, tokenHint: result.tokenHint }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Could not exchange pairing.", 500);
  }
}
