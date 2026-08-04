import type { User } from "@supabase/supabase-js";
import { afterEach, describe, expect, it } from "vitest";
import { isDemoMode, isGithubUser, isPublicSignupEnabled } from "./supabase";

const originalNodeEnv = process.env.NODE_ENV;
const originalPublicSignup = process.env.PUBLIC_SIGNUP_ENABLED;
const env = process.env as Record<string, string | undefined>;

afterEach(() => {
  if (originalNodeEnv === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = originalNodeEnv;
  if (originalPublicSignup === undefined) delete env.PUBLIC_SIGNUP_ENABLED;
  else env.PUBLIC_SIGNUP_ENABLED = originalPublicSignup;
});

describe("public GitHub signup", () => {
  it("recognizes a GitHub identity with a stable provider ID", () => {
    const user = {
      identities: [{ provider: "github", identity_data: { user_id: "42" } }],
    } as unknown as User;

    expect(isGithubUser(user)).toBe(true);
  });

  it("rejects an identity without a numeric GitHub ID", () => {
    const user = {
      identities: [{ provider: "github", identity_data: { user_id: "not-a-github-id" } }],
    } as unknown as User;

    expect(isGithubUser(user)).toBe(false);
  });

  it("requires the public signup flag to be explicitly enabled", () => {
    delete env.PUBLIC_SIGNUP_ENABLED;
    expect(isPublicSignupEnabled()).toBe(false);
    env.PUBLIC_SIGNUP_ENABLED = "true";
    expect(isPublicSignupEnabled()).toBe(true);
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
