import { getLearnerSession } from "../../../../lib/auth";
import { jsonError } from "../../../../lib/api";
import { deleteLearningItem, getLearningItem, suppressLearningItem } from "../../../../lib/store";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getLearnerSession();
  if (!session) return jsonError("Authentication required.", 401);
  const { id } = await context.params;
  const item = await getLearningItem(session.learnerId, id);
  if (!item) return jsonError("Learning Item not found.", 404);
  return Response.json({ item }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getLearnerSession();
  if (!session) return jsonError("Authentication required.", 401);
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { action?: string } | null;
  if (body?.action === "delete") {
    const deleted = await deleteLearningItem(session.learnerId, id);
    return deleted ? Response.json({ ok: true }, { headers: { "cache-control": "no-store" } }) : jsonError("Learning Item not found.", 404);
  }
  if (body?.action === "not_useful") {
    const suppressed = await suppressLearningItem(session.learnerId, id);
    return suppressed ? Response.json({ ok: true }, { headers: { "cache-control": "no-store" } }) : jsonError("Learning Item not found.", 404);
  }
  return jsonError("Unknown item action.");
}
