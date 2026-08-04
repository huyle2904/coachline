import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createRequestSupabaseClient, createServiceSupabaseClient, extractGithubUserId, isGithubUser, isPublicSignupEnabled } from "../../../lib/supabase";
import { RETURN_TO_COOKIE, safeInternalPath } from "../../../lib/redirect";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  if (!code) redirect("/login?error=missing_code");
  const client = await createRequestSupabaseClient();
  if (!client) redirect("/library");
  const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
  if (exchangeError) redirect("/login?error=oauth_exchange_failed");
  const { data } = await client.auth.getUser();
  if (!data.user || !isGithubUser(data.user)) {
    await client.auth.signOut();
    redirect("/login?error=invalid_provider");
  }

  const service = createServiceSupabaseClient();
  if (service) {
    const { data: existingProfile, error: profileError } = await service
      .from("learner_profiles")
      .select("id")
      .eq("id", data.user.id)
      .maybeSingle();
    if (profileError) redirect("/login?error=account_setup_failed");
    if (!existingProfile && !isPublicSignupEnabled()) {
      await client.auth.signOut();
      redirect("/login?error=signup_disabled");
    }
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
  const cookieStore = await cookies();
  const returnTo = safeInternalPath(cookieStore.get(RETURN_TO_COOKIE)?.value);
  cookieStore.delete(RETURN_TO_COOKIE);
  redirect(returnTo);
}
