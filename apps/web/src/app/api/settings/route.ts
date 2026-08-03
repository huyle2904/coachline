import { coachingDepthSchema, coachingModeSchema } from "@coachline/contracts";
import { getLearnerSession } from "../../../lib/auth";
import { jsonError } from "../../../lib/api";
import { getPreferences, savePreferences } from "../../../lib/store";

export async function GET() {
  const session = await getLearnerSession();
  if (!session) return jsonError("Authentication required.", 401);
  return Response.json(await getPreferences(session.learnerId), { headers: { "cache-control": "no-store" } });
}

export async function PATCH(request: Request) {
  const session = await getLearnerSession();
  if (!session) return jsonError("Authentication required.", 401);
  const body = (await request.json().catch(() => null)) as { mode?: unknown; depth?: unknown } | null;
  const mode = coachingModeSchema.safeParse(body?.mode);
  const depth = coachingDepthSchema.safeParse(body?.depth);
  if (!mode.success || !depth.success) return jsonError("Invalid coaching mode or depth.");
  await savePreferences(session.learnerId, { mode: mode.data, depth: depth.data });
  return Response.json({ mode: mode.data, depth: depth.data }, { headers: { "cache-control": "no-store" } });
}
