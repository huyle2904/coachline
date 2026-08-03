import { redirect } from "next/navigation";
import { createRequestSupabaseClient } from "../../../lib/supabase";

export async function GET(request: Request) {
  const client = await createRequestSupabaseClient();
  if (!client) redirect("/library");
  const origin = process.env.APP_BASE_URL?.trim() || new URL(request.url).origin;
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "github",
    options: { redirectTo: `${origin}/auth/callback` },
  });
  if (error || !data.url) redirect("/login?error=oauth_start_failed");
  redirect(data.url);
}
