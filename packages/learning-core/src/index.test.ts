import { describe, expect, it } from "vitest";
import { buildCanonicalKey, generateAgentToken, hashAgentToken, hashCanonicalKey, MemoryLearningRepository, normalizeForKey, recordLearningEvent } from "./index.js";

const principal = {
  learnerId: "00000000-0000-4000-8000-000000000001",
  tokenId: "00000000-0000-4000-8000-000000000002",
  scopes: ["learning:write" as const],
};

const event = {
  schemaVersion: 1 as const,
  idempotencyKey: "turn-1",
  agentKind: "codex" as const,
  coachingDepth: "balanced" as const,
  category: "vocabulary" as const,
  focusType: "word_choice" as const,
  sourceExcerpt: "fix the bug on landing page",
  displayedLine: '🔤 "on landing page" → "on the landing page"',
  answer: "on the landing page",
  explanationVi: "Dùng mạo từ khi nói về một trang cụ thể.",
  exampleEn: "The landing page loads quickly.",
};

describe("normalization and tokens", () => {
  it("normalizes Unicode and whitespace for exact matching", () => {
    expect(normalizeForKey("  Café\u00a0PAGE  ")).toBe("café page");
  });

  it("generates a hashable agent token", () => {
    const generated = generateAgentToken();
    expect(generated.token).toMatch(/^cln_[A-Za-z0-9_-]{43}$/u);
    expect(hashAgentToken(generated.token)).toBe(generated.tokenHash);
    expect(generated.hint).toContain("...");
  });
});

describe("learning ingestion", () => {
  it("aggregates exact repeats and keeps idempotent events", async () => {
    const repository = new MemoryLearningRepository();
    const first = await recordLearningEvent(principal, event, repository);
    const duplicate = await recordLearningEvent(principal, event, repository);
    const second = await recordLearningEvent(principal, { ...event, idempotencyKey: "turn-2" }, repository);

    expect(first.receipt).toMatchObject({ accepted: true });
    expect(duplicate.receipt).toMatchObject({ accepted: true, duplicate: true });
    expect(second.receipt.itemId).toBe(first.receipt.itemId);
    expect((await repository.listItems(principal.learnerId))[0]?.encounterCount).toBe(2);
  });

  it("rejects secrets and code blocks before persistence", async () => {
    const repository = new MemoryLearningRepository();
    const secretResult = await recordLearningEvent(principal, { ...event, idempotencyKey: "secret", sourceExcerpt: "token=ghp_12345678901234567890" }, repository);
    const codeResult = await recordLearningEvent(principal, { ...event, idempotencyKey: "code", sourceExcerpt: "```ts\nconst password = 'secret'\n```" }, repository);

    expect(secretResult).toMatchObject({ failure: "redacted", receipt: { accepted: false } });
    expect(codeResult).toMatchObject({ failure: "redacted", receipt: { accepted: false } });
    expect(await repository.listItems(principal.learnerId)).toHaveLength(0);
  });

  it("deletes and suppresses items", async () => {
    const repository = new MemoryLearningRepository();
    const first = await recordLearningEvent(principal, event, repository);
    expect(await repository.suppressItem(principal.learnerId, first.receipt.itemId!)).toBe(true);
    const suppressedItem = await repository.findItemByKey(principal.learnerId, event.category, hashCanonicalKey(buildCanonicalKey(event)));
    expect(suppressedItem).toMatchObject({ status: "suppressed", sourceExcerpt: "", displayedLine: "", answer: "", explanationVi: "", exampleEn: "" });
    const suppressed = await recordLearningEvent(principal, { ...event, idempotencyKey: "after-suppression" }, repository);
    expect(suppressed).toMatchObject({ failure: "suppressed", receipt: { accepted: false, suppressed: true } });
    expect(await repository.deleteItem(principal.learnerId, first.receipt.itemId!)).toBe(true);
  });
});
