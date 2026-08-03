import { describe, expect, it } from "vitest";
import { authenticateAgentRequest, consumeAgentWriteRateLimit } from "./api";

describe("Agent Token write limits", () => {
  it("allows 60 writes and blocks the next write in the window", async () => {
    const tokenId = crypto.randomUUID();
    for (let index = 0; index < 60; index += 1) {
      expect((await consumeAgentWriteRateLimit(tokenId)).allowed).toBe(true);
    }
    const blocked = await consumeAgentWriteRateLimit(tokenId);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});

describe("local demo authentication", () => {
  it("accepts a correctly formatted bearer token after a demo server restart", async () => {
    const token = `cln_${"a".repeat(43)}`;
    const principal = await authenticateAgentRequest(new Request("http://localhost/api/mcp", { headers: { authorization: `Bearer ${token}` } }));
    expect(principal).toMatchObject({ learnerId: "00000000-0000-4000-8000-000000000001", scopes: ["context:read", "learning:write"] });
  });

  it("fails closed instead of accepting demo tokens in production", async () => {
    const env = process.env as Record<string, string | undefined>;
    const previousNodeEnv = process.env.NODE_ENV;
    env.NODE_ENV = "production";
    try {
      const token = `cln_${"a".repeat(43)}`;
      await expect(authenticateAgentRequest(new Request("http://localhost/api/mcp", { headers: { authorization: `Bearer ${token}` } }))).resolves.toBeNull();
    } finally {
      if (previousNodeEnv === undefined) delete env.NODE_ENV;
      else env.NODE_ENV = previousNodeEnv;
    }
  });
});
