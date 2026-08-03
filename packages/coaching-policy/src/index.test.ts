import { describe, expect, it } from "vitest";
import {
  buildCoachingPolicy,
  isEligiblePrompt,
  parseCoachlineCommand,
  resolveConversationSettings,
} from "./index.js";

describe("Coachline commands", () => {
  it("parses mode and depth commands", () => {
    expect(parseCoachlineCommand("/coachline always")).toEqual({
      kind: "mode",
      mode: "always",
    });
    expect(parseCoachlineCommand("/coachline depth vocabulary")).toEqual({
      kind: "depth",
      depth: "vocabulary",
    });
  });

  it("rejects malformed commands", () => {
    expect(parseCoachlineCommand("/coachline depth")).toBeNull();
    expect(parseCoachlineCommand("/coachline maybe")).toBeNull();
    expect(parseCoachlineCommand("/coachline on now")).toBeNull();
  });

  it("applies commands in order and supports reset", () => {
    expect(
      resolveConversationSettings("on", "balanced", [
        { kind: "mode", mode: "always" },
        { kind: "depth", depth: "full" },
        { kind: "reset" },
      ]),
    ).toEqual({ mode: "on", depth: "balanced" });
  });
});

describe("Eligible Prompts", () => {
  it("excludes commands, confirmations, and code-only messages", () => {
    expect(isEligiblePrompt("/coachline status")).toBe(false);
    expect(isEligiblePrompt("continue")).toBe(false);
    expect(isEligiblePrompt("```ts\nconst value = 1\n```")).toBe(false);
  });

  it("accepts a normal software request", () => {
    expect(isEligiblePrompt("Please fix the dropdown bug in the header.")).toBe(true);
  });
});

describe("policy artifact", () => {
  it("includes the active conversation settings", () => {
    const policy = buildCoachingPolicy({ mode: "always", depth: "full" });
    expect(policy).toContain("Current conversation mode: always");
    expect(policy).toContain("Current conversation depth: full");
  });
});
