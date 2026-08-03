import type { User } from "@supabase/supabase-js";
import { afterEach, describe, expect, it } from "vitest";
import { getAllowedGithubUserIds, isAllowedGithubUser, isDemoMode } from "./supabase";

const originalAllowedIds = process.env.ALLOWED_GITHUB_USER_IDS;
const originalOwnerId = process.env.OWNER_GITHUB_USER_ID;
const originalNodeEnv = process.env.NODE_ENV;
const env = process.env as Record<string, string | undefined>;

afterEach(() => {
  if (originalAllowedIds === undefined) delete env.ALLOWED_GITHUB_USER_IDS;
  else env.ALLOWED_GITHUB_USER_IDS = originalAllowedIds;
  if (originalOwnerId === undefined) delete env.OWNER_GITHUB_USER_ID;
  else env.OWNER_GITHUB_USER_ID = originalOwnerId;
  if (originalNodeEnv === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = originalNodeEnv;
});

describe("GitHub allowlist", () => {
  it("accepts multiple configured IDs and the legacy owner ID", () => {
    env.ALLOWED_GITHUB_USER_IDS = " 101,202, 303 ";
    env.OWNER_GITHUB_USER_ID = "legacy-owner";

    expect(getAllowedGithubUserIds()).toEqual(new Set(["101", "202", "303", "legacy-owner"]));
  });

  it("matches the GitHub user ID from the identity payload", () => {
    env.ALLOWED_GITHUB_USER_IDS = "42";
    const user = {
      identities: [{ provider: "github", identity_data: { user_id: "42" } }],
    } as unknown as User;

    expect(isAllowedGithubUser(user)).toBe(true);
  });
});

describe("demo mode", () => {
  it("is disabled in production when Supabase is not configured", () => {
    delete env.NEXT_PUBLIC_SUPABASE_URL;
    delete env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete env.SUPABASE_SERVICE_ROLE_KEY;
    env.NODE_ENV = "production";

    expect(isDemoMode()).toBe(false);
  });
});
