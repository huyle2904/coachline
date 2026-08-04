import { getLearnerSession } from "../../../../lib/auth";
import { jsonError } from "../../../../lib/api";
import { approveAgentPairing, denyAgentPairing } from "../../../../lib/pairing";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const requestOrigin = request.headers.get("origin");
  const appOrigin = (process.env.APP_BASE_URL?.trim() || new URL(request.url).origin).replace(/\/$/u, "");
  if (requestOrigin && requestOrigin.replace(/\/$/u, "") !== appOrigin) return jsonError("Invalid request origin.", 403);
  const session = await getLearnerSession();
  if (!session || session.isDemo) return jsonError("Authentication required.", 401);
  const body = await request.json().catch(() => null) as { userCode?: unknown; action?: unknown } | null;
  if (!body || typeof body.userCode !== "string") return jsonError("userCode is required.");
  const action = body.action === "deny" ? "deny" : "approve";
  try {
    if (action === "deny") {
      const denied = await denyAgentPairing(body.userCode, session.learnerId);
      return Response.json({ status: denied ? "denied" : "not_found" }, { headers: { "cache-control": "no-store" } });
    }
    const result = await approveAgentPairing(body.userCode, session.learnerId);
    const statusCode = ["invalid", "expired", "denied", "consumed"].includes(result.status) ? 400 : 200;
    return Response.json(result, { status: statusCode, headers: { "cache-control": "no-store" } });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Could not update pairing.", 500);
  }
}
