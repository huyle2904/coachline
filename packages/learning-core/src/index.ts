import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  agentPrincipalSchema,
  learningEventInputSchema,
  type AgentPrincipal,
  type LearningEventInput,
  type LearningEventReceipt,
  type LearningItemView,
  type LearningCategory,
} from "@coachline/contracts";

export const KEY_SEPARATOR = "\u001f";

export function normalizeForKey(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/gu, " ").toLocaleLowerCase("en-US");
}

export function buildCanonicalKey(input: Pick<LearningEventInput, "category" | "sourceExcerpt" | "answer" | "technicalConcept">): string {
  if (input.category === "technical_concept") {
    const term = input.technicalConcept?.term ?? input.answer;
    return [input.category, normalizeForKey(term)].join(KEY_SEPARATOR);
  }

  return [input.category, normalizeForKey(input.sourceExcerpt), normalizeForKey(input.answer)].join(KEY_SEPARATOR);
}

export function hashCanonicalKey(canonicalKey: string): string {
  return createHash("sha256").update(canonicalKey, "utf8").digest("hex");
}

export type RedactionReason = "fenced_code" | "secret" | "internal_url" | "log_dump";

const secretPatterns: readonly RegExp[] = [
  /-----BEGIN [A-Z ]+ PRIVATE KEY-----/u,
  /(?:sk|pk|ghp|github_pat|xox[baprs])[-_][A-Za-z0-9_-]{12,}/u,
  /(?:password|passwd|secret|api[_-]?key|access[_-]?token)\s*[:=]\s*\S+/iu,
  /cln_[A-Za-z0-9_-]{20,}/u,
];

const internalUrlPattern = /https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|10\.(?:\d{1,3}\.){2}\d{1,3}|192\.168\.(?:\d{1,3}\.)\d{1,3}|[\w-]+\.internal)(?::\d+)?(?:\/\S*)?/iu;

export function redactionReasons(value: string): RedactionReason[] {
  const reasons: RedactionReason[] = [];
  if (/```[\s\S]*```/u.test(value)) reasons.push("fenced_code");
  if (secretPatterns.some((pattern) => pattern.test(value))) reasons.push("secret");
  if (internalUrlPattern.test(value)) reasons.push("internal_url");
  if (/^(?:\s*(?:at |GET |POST |PUT |PATCH |DELETE |ERROR|WARN|INFO|DEBUG|Traceback|[\[{]))/imu.test(value) && value.split(/\r?\n/u).length >= 5) {
    reasons.push("log_dump");
  }
  return reasons;
}

export function hasSensitiveContent(value: string): boolean {
  return redactionReasons(value).length > 0;
}

export type StoredLearningItem = LearningItemView & {
  learnerId: string;
  normalizedKeyHash: string;
};

export type StoredLearningEvent = {
  id: string;
  learnerId: string;
  learningItemId: string;
  idempotencyKey: string;
  createdAt: string;
};

export interface LearningRepository {
  findEventByIdempotencyKey(learnerId: string, idempotencyKey: string): Promise<StoredLearningEvent | null>;
  findItemByKey(learnerId: string, category: LearningCategory, normalizedKeyHash: string): Promise<StoredLearningItem | null>;
  recordEvent(input: {
    learnerId: string;
    idempotencyKey: string;
    agentKind: LearningEventInput["agentKind"];
    coachingDepth: LearningEventInput["coachingDepth"];
    normalizedKeyHash: string;
    learning: Omit<LearningItemView, "id" | "encounterCount" | "firstSeenAt" | "lastSeenAt" | "status">;
  }): Promise<{ item: StoredLearningItem; event: StoredLearningEvent }>;
  listItems(learnerId: string, category?: LearningCategory): Promise<StoredLearningItem[]>;
  listSuppressedKeyHashes(learnerId: string): Promise<string[]>;
  deleteItem(learnerId: string, itemId: string): Promise<boolean>;
  suppressItem(learnerId: string, itemId: string): Promise<boolean>;
}

export function toLearningItemView(item: StoredLearningItem): LearningItemView {
  const { learnerId: _learnerId, normalizedKeyHash: _normalizedKeyHash, ...view } = item;
  return view;
}

export class MemoryLearningRepository implements LearningRepository {
  private readonly items = new Map<string, StoredLearningItem>();
  private readonly events = new Map<string, StoredLearningEvent>();

  async findEventByIdempotencyKey(learnerId: string, idempotencyKey: string): Promise<StoredLearningEvent | null> {
    return this.events.get(`${learnerId}${KEY_SEPARATOR}${idempotencyKey}`) ?? null;
  }

  async findItemByKey(learnerId: string, category: LearningCategory, normalizedKeyHash: string): Promise<StoredLearningItem | null> {
    for (const item of this.items.values()) {
      if (item.learnerId === learnerId && item.category === category && item.normalizedKeyHash === normalizedKeyHash) return item;
    }
    return null;
  }

  async recordEvent(input: {
    learnerId: string;
    idempotencyKey: string;
    agentKind: LearningEventInput["agentKind"];
    coachingDepth: LearningEventInput["coachingDepth"];
    normalizedKeyHash: string;
    learning: Omit<LearningItemView, "id" | "encounterCount" | "firstSeenAt" | "lastSeenAt" | "status">;
  }): Promise<{ item: StoredLearningItem; event: StoredLearningEvent }> {
    const now = new Date().toISOString();
    const itemKey = `${input.learnerId}${KEY_SEPARATOR}${input.learning.category}${KEY_SEPARATOR}${input.normalizedKeyHash}`;
    const existing = this.items.get(itemKey);
    const item: StoredLearningItem = existing
      ? { ...existing, ...input.learning, encounterCount: existing.encounterCount + 1, lastSeenAt: now, status: existing.status }
      : {
          ...input.learning,
          id: randomUUID(),
          learnerId: input.learnerId,
          normalizedKeyHash: input.normalizedKeyHash,
          encounterCount: 1,
          firstSeenAt: now,
          lastSeenAt: now,
          status: "active",
        };
    this.items.set(itemKey, item);

    const event: StoredLearningEvent = {
      id: randomUUID(),
      learnerId: input.learnerId,
      learningItemId: item.id,
      idempotencyKey: input.idempotencyKey,
      createdAt: now,
    };
    this.events.set(`${input.learnerId}${KEY_SEPARATOR}${input.idempotencyKey}`, event);
    return { item, event };
  }

  async listItems(learnerId: string, category?: LearningCategory): Promise<StoredLearningItem[]> {
    return [...this.items.values()]
      .filter((item) => item.learnerId === learnerId && item.status === "active" && (category === undefined || item.category === category))
      .sort((a, b) => b.lastSeenAt.localeCompare(a.lastSeenAt));
  }

  async listSuppressedKeyHashes(learnerId: string): Promise<string[]> {
    return [...this.items.values()]
      .filter((item) => item.learnerId === learnerId && item.status === "suppressed")
      .map((item) => item.normalizedKeyHash);
  }

  async deleteItem(learnerId: string, itemId: string): Promise<boolean> {
    const matching = [...this.items.entries()].find(([, item]) => item.learnerId === learnerId && item.id === itemId);
    if (!matching) return false;
    this.items.delete(matching[0]);
    for (const [eventKey, event] of this.events.entries()) {
      if (event.learnerId === learnerId && event.learningItemId === itemId) this.events.delete(eventKey);
    }
    return true;
  }

  async suppressItem(learnerId: string, itemId: string): Promise<boolean> {
    const matching = [...this.items.entries()].find(([, item]) => item.learnerId === learnerId && item.id === itemId);
    if (!matching) return false;
    this.items.set(matching[0], {
      ...matching[1],
      status: "suppressed",
      sourceExcerpt: "",
      displayedLine: "",
      answer: "",
      explanationVi: "",
      exampleEn: "",
      ...(matching[1].technicalConcept ? { technicalConcept: { term: "", meaningVi: "", whenToUseVi: "" } } : {}),
    });
    for (const [eventKey, event] of this.events.entries()) {
      if (event.learnerId === learnerId && event.learningItemId === itemId) this.events.delete(eventKey);
    }
    return true;
  }
}

export type IngestionFailure = "invalid" | "forbidden" | "redacted" | "duplicate" | "suppressed";

export class LearningEventSuppressedError extends Error {
  constructor() {
    super("Learning Item is suppressed.");
    this.name = "LearningEventSuppressedError";
  }
}

export async function recordLearningEvent(
  principal: AgentPrincipal,
  rawInput: unknown,
  repository: LearningRepository,
): Promise<{ receipt: LearningEventReceipt; failure?: IngestionFailure }> {
  const principalResult = agentPrincipalSchema.safeParse(principal);
  if (!principalResult.success || !principalResult.data.scopes.includes("learning:write")) {
    return { receipt: { accepted: false }, failure: "forbidden" };
  }

  const parsed = learningEventInputSchema.safeParse(rawInput);
  if (!parsed.success) return { receipt: { accepted: false }, failure: "invalid" };
  const input = parsed.data;
  const redactable = [input.sourceExcerpt, input.displayedLine, input.answer, input.explanationVi, input.exampleEn];
  if (input.technicalConcept) redactable.push(input.technicalConcept.term, input.technicalConcept.meaningVi, input.technicalConcept.whenToUseVi);
  if (redactable.some(hasSensitiveContent)) return { receipt: { accepted: false }, failure: "redacted" };

  const priorEvent = await repository.findEventByIdempotencyKey(principal.learnerId, input.idempotencyKey);
  if (priorEvent) return { receipt: { accepted: true, itemId: priorEvent.learningItemId, duplicate: true }, failure: "duplicate" };

  const normalizedKeyHash = hashCanonicalKey(buildCanonicalKey(input));
  const existingItem = await repository.findItemByKey(principal.learnerId, input.category, normalizedKeyHash);
  if (existingItem?.status === "suppressed") return { receipt: { accepted: false, suppressed: true }, failure: "suppressed" };

  let item: StoredLearningItem;
  try {
    ({ item } = await repository.recordEvent({
      learnerId: principal.learnerId,
      idempotencyKey: input.idempotencyKey,
      agentKind: input.agentKind,
      coachingDepth: input.coachingDepth,
      normalizedKeyHash,
      learning: {
        category: input.category,
        focusType: input.focusType,
        sourceExcerpt: input.sourceExcerpt,
        displayedLine: input.displayedLine,
        answer: input.answer,
        explanationVi: input.explanationVi,
        exampleEn: input.exampleEn,
        ...(input.technicalConcept ? { technicalConcept: input.technicalConcept } : {}),
      },
    }));
  } catch (error) {
    if (error instanceof LearningEventSuppressedError) return { receipt: { accepted: false, suppressed: true }, failure: "suppressed" };
    throw error;
  }
  return { receipt: { accepted: true, itemId: item.id } };
}

export type GeneratedAgentToken = {
  token: string;
  tokenHash: string;
  hint: string;
};

export function generateAgentToken(): GeneratedAgentToken {
  const token = `cln_${randomBytes(32).toString("base64url")}`;
  return { token, tokenHash: hashAgentToken(token), hint: `${token.slice(0, 8)}...${token.slice(-4)}` };
}

export function hashAgentToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function isAgentTokenFormat(token: string): boolean {
  return /^cln_[A-Za-z0-9_-]{43}$/u.test(token);
}
