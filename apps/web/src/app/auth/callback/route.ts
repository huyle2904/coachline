import { redirect } from "next/navigation";
import { createRequestSupabaseClient, createServiceSupabaseClient, extractGithubUserId, isAllowedGithubUser } from "../../../lib/supabase";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  if (!code) redirect("/login?error=missing_code");
  const client = await createRequestSupabaseClient();
  if (!client) redirect("/library");
  const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
  if (exchangeError) redirect("/login?error=oauth_exchange_failed");
  const { data } = await client.auth.getUser();
  if (!data.user || !isAllowedGithubUser(data.user)) {
    await client.auth.signOut();
    redirect("/login?error=not_allowlisted");
  }

  const service = createServiceSupabaseClient();
  if (service) {
    await service.from("learner_profiles").upsert({
      id: data.user.id,
      github_user_id: extractGithubUserId(data.user) ?? data.user.id,
      display_name: data.user.user_metadata?.user_name ?? data.user.email ?? null,
    });
    await service.from("learner_preferences").upsert({
      learner_id: data.user.id,
      coaching_mode: "on",
      coaching_depth: "balanced",
    }, { onConflict: "learner_id", ignoreDuplicates: true });
  }
  redirect("/library");
}
