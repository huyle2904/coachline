import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { cookies } from "next/headers";

export type SupabaseConfig = {
  url: string;
  anonKey: string;
  serviceRoleKey?: string;
};

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !anonKey || !serviceRoleKey) return null;
  return { url, anonKey, serviceRoleKey };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export function isDemoMode(): boolean {
  return !isSupabaseConfigured() && process.env.NODE_ENV !== "production";
}

export function isPublicSignupEnabled(): boolean {
  const value = process.env.PUBLIC_SIGNUP_ENABLED?.trim().toLowerCase();
  return value === "true" || value === "1" || value === "yes";
}

export async function createRequestSupabaseClient(): Promise<SupabaseClient | null> {
  const config = getSupabaseConfig();
  if (!config) return null;
  const cookieStore = await cookies();
  return createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: Parameters<typeof cookieStore.set>[2] }>) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            if (options) cookieStore.set(name, value, options);
            else cookieStore.set(name, value);
          }
        } catch {
          // Server Components cannot always write cookies. Route handlers can.
        }
      },
    },
  });
}

export function createServiceSupabaseClient(): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (!config?.serviceRoleKey) return null;
  return createClient(config.url, config.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function extractGithubUserId(user: User): string | null {
  const identity = user.identities?.find((entry) => entry.provider === "github");
  const identityData = identity?.identity_data as { sub?: string; user_id?: string } | undefined;
  const rawId = identityData?.user_id ?? identityData?.sub ?? user.user_metadata?.provider_id;
  if (rawId === undefined || rawId === null) return null;
  const normalizedId = String(rawId).trim();
  return /^\d+$/.test(normalizedId) ? normalizedId : null;
}

export function isGithubUser(user: User): boolean {
  const identity = user.identities?.find((entry) => entry.provider === "github");
  return Boolean(identity && extractGithubUserId(user));
}
