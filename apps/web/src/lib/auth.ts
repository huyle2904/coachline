import type { User } from "@supabase/supabase-js";
import { createRequestSupabaseClient, isAllowedGithubUser, isDemoMode } from "./supabase";

export const DEMO_LEARNER_ID = "00000000-0000-4000-8000-000000000001";
export const DEMO_TOKEN_ID = "00000000-0000-4000-8000-000000000002";

export type LearnerSession = {
  learnerId: string;
  user: User | null;
  isDemo: boolean;
  isOwner: boolean;
};

export async function getLearnerSession(): Promise<LearnerSession | null> {
  if (isDemoMode()) {
    return { learnerId: DEMO_LEARNER_ID, user: null, isDemo: true, isOwner: true };
  }

  const client = await createRequestSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  if (!isAllowedGithubUser(data.user)) return null;
  return { learnerId: data.user.id, user: data.user, isDemo: false, isOwner: false };
}

export async function requireLearnerSession(): Promise<LearnerSession> {
  const session = await getLearnerSession();
  if (!session) throw new Error("Learner authentication is required.");
  return session;
}

export function learnerDisplayName(session: LearnerSession): string {
  if (session.isDemo) return "Demo Learner";
  return session.user?.user_metadata?.user_name ?? session.user?.email ?? "Learner";
}
