import { learningCategorySchema } from "@coachline/contracts";
import { getLearnerSession } from "../../../lib/auth";
import { jsonError } from "../../../lib/api";
import { listLearningItems } from "../../../lib/store";

export async function GET(request: Request) {
  const session = await getLearnerSession();
  if (!session) return jsonError("Authentication required.", 401);
  const categoryParam = new URL(request.url).searchParams.get("category");
  const categoryResult = categoryParam ? learningCategorySchema.safeParse(categoryParam) : { success: true as const, data: undefined };
  if (!categoryResult.success) return jsonError("Unknown learning category.");
  return Response.json({ items: await listLearningItems(session.learnerId, categoryResult.data) }, { headers: { "cache-control": "no-store" } });
}
