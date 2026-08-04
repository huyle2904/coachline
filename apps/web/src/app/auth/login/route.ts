import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createRequestSupabaseClient } from "../../../lib/supabase";
import { RETURN_TO_COOKIE, safeInternalPath } from "../../../lib/redirect";

export async function GET(request: Request) {
  const client = await createRequestSupabaseClient();
  if (!client) redirect("/library");
  const origin = process.env.APP_BASE_URL?.trim() || new URL(request.url).origin;
  const returnTo = safeInternalPath(new URL(request.url).searchParams.get("returnTo"));
  const cookieStore = await cookies();
  cookieStore.set(RETURN_TO_COOKIE, returnTo, {
    httpOnly: true,
    sameSite: "lax",
    secure: new URL(origin).protocol === "https:",
    maxAge: 600,
    path: "/",
  });
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "github",
    options: { redirectTo: `${origin}/auth/callback` },
  });
  if (error || !data.url) redirect("/login?error=oauth_start_failed");
  redirect(data.url);
}
