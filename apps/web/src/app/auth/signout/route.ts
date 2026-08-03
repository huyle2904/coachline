import { redirect } from "next/navigation";
import { createRequestSupabaseClient } from "../../../lib/supabase";

export async function GET() {
  const client = await createRequestSupabaseClient();
  if (client) await client.auth.signOut();
  redirect("/login");
}
