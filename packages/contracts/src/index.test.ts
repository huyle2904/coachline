import { describe, expect, it } from "vitest";
import {
  learningEventInputSchema,
  sessionContextSchema,
} from "./index.js";

const validVocabularyEvent = {
  schemaVersion: 1 as const,
  idempotencyKey: "session-1-turn-1",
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

describe("Learning Event contract", () => {
  it("accepts a valid vocabulary event", () => {
    expect(learningEventInputSchema.parse(validVocabularyEvent)).toEqual(
      validVocabularyEvent,
    );
  });

  it("rejects a mismatched coaching icon", () => {
    const result = learningEventInputSchema.safeParse({
      ...validVocabularyEvent,
      displayedLine: '✍️ "on landing page" → "on the landing page"',
    });

    expect(result.success).toBe(false);
  });

  it("rejects more than one leading coaching icon", () => {
    const result = learningEventInputSchema.safeParse({
      ...validVocabularyEvent,
      displayedLine: 'ðŸ”¤ ðŸ”¤ "on landing page" â†’ "on the landing page"',
    });

    expect(result.success).toBe(false);
  });

  it("requires technical concept details for technical terms", () => {
    const result = learningEventInputSchema.safeParse({
      ...validVocabularyEvent,
      category: "technical_concept",
      focusType: "technical_term",
      displayedLine: '💡 Suggested term: "idempotency"',
      answer: "idempotency",
    });

    expect(result.success).toBe(false);
  });

  it("counts Unicode characters instead of UTF-16 code units", () => {
    const result = learningEventInputSchema.safeParse({
      ...validVocabularyEvent,
      sourceExcerpt: "🙂".repeat(500),
    });

    expect(result.success).toBe(true);
  });
});

describe("Session context contract", () => {
  it("accepts a valid context response", () => {
    expect(
      sessionContextSchema.parse({
        schemaVersion: 1,
        policyVersion: "1.0.0",
        mode: "on",
        depth: "balanced",
        suppressedKeyHashes: [],
      }),
    ).toMatchObject({ mode: "on", depth: "balanced" });
  });

  it("rejects malformed suppression hashes", () => {
    const result = sessionContextSchema.safeParse({
      schemaVersion: 1,
      policyVersion: "1.0.0",
      mode: "on",
      depth: "balanced",
      suppressedKeyHashes: ["not-a-sha256"],
    });

    expect(result.success).toBe(false);
  });
});
