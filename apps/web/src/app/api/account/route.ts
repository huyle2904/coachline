import { getLearnerSession } from "../../../lib/auth";
import { jsonError } from "../../../lib/api";
import { createServiceSupabaseClient } from "../../../lib/supabase";

export async function DELETE() {
  const session = await getLearnerSession();
  if (!session || session.isDemo) return jsonError("Authentication required.", 401);
  const service = createServiceSupabaseClient();
  if (!service) return jsonError("Supabase is not configured.", 503);
  const { error } = await service.auth.admin.deleteUser(session.learnerId);
  if (error) return jsonError("Could not delete account.", 500);
  return Response.json({ deleted: true }, { headers: { "cache-control": "no-store" } });
}
