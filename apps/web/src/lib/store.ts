import {
  generateAgentToken,
  MemoryLearningRepository,
  recordLearningEvent,
  toLearningItemView,
  type LearningRepository,
} from "@coachline/learning-core";
import type { CoachingDepth, CoachingMode, LearningCategory, LearningItemView, SessionContext } from "@coachline/contracts";
import { DEMO_LEARNER_ID, DEMO_TOKEN_ID } from "./auth";
import { createRequestSupabaseClient, createServiceSupabaseClient, isDemoMode } from "./supabase";
import { SupabaseLearningRepository } from "./supabase-learning-repository";

type TokenRecord = {
  id: string;
  learnerId: string;
  name: string;
  tokenHash: string;
  tokenHint: string;
  scopes: readonly ("context:read" | "learning:write")[];
  lastUsedAt: string | null;
  revokedAt: string | null;
  expiresAt: string | null;
  installationId?: string | null;
  deviceName?: string | null;
  agentKinds?: readonly string[] | null;
  createdAt: string;
};

type StoreState = {
  repository: MemoryLearningRepository;
  preferences: Map<string, { mode: CoachingMode; depth: CoachingDepth }>;
  tokens: Map<string, TokenRecord>;
  rateWindows: Map<string, { startedAt: number; count: number }>;
  seeded: boolean;
};

const storeKey = "__coachline_store__";
const globalState = globalThis as typeof globalThis & { [storeKey]?: StoreState };

function getState(): StoreState {
  if (!globalState[storeKey]) {
    globalState[storeKey] = {
      repository: new MemoryLearningRepository(),
      preferences: new Map([[DEMO_LEARNER_ID, { mode: "on", depth: "balanced" }]]),
      tokens: new Map(),
      rateWindows: new Map(),
      seeded: false,
    };
  }
  return globalState[storeKey]!;
}

export async function consumeAgentWriteRateLimit(tokenId: string): Promise<{ allowed: boolean; retryAfterSeconds: number; reason: string }> {
  const service = createServiceSupabaseClient();
  if (service) {
    const { data, error } = await service.rpc("consume_agent_token_write", { p_token_id: tokenId });
    if (error) throw new Error(`Could not apply Agent Token rate limit: ${error.message}`);
    const result = data as { allowed?: boolean; reason?: string; retryAfterSeconds?: number } | null;
    return { allowed: result?.allowed === true, reason: result?.reason ?? "unknown", retryAfterSeconds: Number(result?.retryAfterSeconds ?? 0) };
  }
  await ensureDemoData();
  const now = Date.now();
  const state = getState();
  state.rateWindows ??= new Map();
  const current = state.rateWindows.get(tokenId);
  if (!current || now - current.startedAt >= 60_000) {
    state.rateWindows.set(tokenId, { startedAt: now, count: 1 });
    return { allowed: true, reason: "ok", retryAfterSeconds: 0 };
  }
  if (current.count >= 60) return { allowed: false, reason: "rate_limit", retryAfterSeconds: Math.max(1, Math.ceil((60_000 - (now - current.startedAt)) / 1_000)) };
  current.count += 1;
  return { allowed: true, reason: "ok", retryAfterSeconds: 0 };
}

export function getLearningRepository(learnerId?: string): LearningRepository {
  return learnerId ? repositoryFor(learnerId) : getState().repository;
}

function repositoryFor(learnerId: string): LearningRepository {
  const client = createServiceSupabaseClient();
  return client ? new SupabaseLearningRepository(client) : getState().repository;
}

async function requestRepositoryFor(learnerId: string): Promise<LearningRepository> {
  const client = await createRequestSupabaseClient();
  return client ? new SupabaseLearningRepository(client) : repositoryFor(learnerId);
}

export async function ensureDemoData(): Promise<void> {
  if (createServiceSupabaseClient() || !isDemoMode()) return;
  const state = getState();
  if (state.seeded) return;
  state.seeded = true;
  const principal = { learnerId: DEMO_LEARNER_ID, tokenId: DEMO_TOKEN_ID, scopes: ["learning:write" as const] };
  await recordLearningEvent(principal, {
    schemaVersion: 1,
    idempotencyKey: "demo-technical-term",
    agentKind: "codex",
    coachingDepth: "balanced",
    category: "technical_concept",
    focusType: "technical_term",
    sourceExcerpt: "The save request can run twice safely.",
    displayedLine: '💡 Suggested term: "idempotent"',
    answer: "idempotent",
    explanationVi: "Idempotent nghĩa là thực hiện một hay nhiều lần vẫn cho cùng một kết quả.",
    exampleEn: "The endpoint is idempotent, so retrying the request is safe.",
    technicalConcept: {
      term: "idempotent",
      meaningVi: "Có thể lặp lại mà không làm thay đổi kết quả cuối cùng.",
      whenToUseVi: "Dùng khi mô tả thao tác an toàn khi retry, đặc biệt với API và database.",
    },
  }, state.repository);
  await recordLearningEvent(principal, {
    schemaVersion: 1,
    idempotencyKey: "demo-vocabulary",
    agentKind: "claude_code",
    coachingDepth: "balanced",
    category: "vocabulary",
    focusType: "word_choice",
    sourceExcerpt: "fix the bug on landing page",
    displayedLine: '🔤 "on landing page" → "on the landing page"',
    answer: "on the landing page",
    explanationVi: "Dùng mạo từ khi nói về một trang cụ thể.",
    exampleEn: "The call to action is visible on the landing page.",
  }, state.repository);
  await recordLearningEvent(principal, {
    schemaVersion: 1,
    idempotencyKey: "demo-grammar",
    agentKind: "opencode",
    coachingDepth: "balanced",
    category: "grammar",
    focusType: "sentence_rewrite",
    sourceExcerpt: "The button not work when I click it.",
    displayedLine: '✍️ You mean: "The button does not work when I click it."',
    answer: "The button does not work when I click it.",
    explanationVi: "Dùng trợ động từ does not với chủ ngữ số ít ở thì hiện tại đơn.",
    exampleEn: "The menu does not open when I click the button.",
  }, state.repository);
  const generated = generateAgentToken();
  state.tokens.set(DEMO_TOKEN_ID, {
    id: DEMO_TOKEN_ID,
    learnerId: DEMO_LEARNER_ID,
    name: "Local development token",
    tokenHash: generated.tokenHash,
    tokenHint: generated.hint,
    scopes: ["context:read", "learning:write"],
    lastUsedAt: null,
    revokedAt: null,
    expiresAt: null,
    createdAt: new Date().toISOString(),
  });
}

export async function listLearningItems(learnerId: string, category?: LearningCategory): Promise<LearningItemView[]> {
  await ensureDemoData();
  const items = await (await requestRepositoryFor(learnerId)).listItems(learnerId, category);
  return items.map(toLearningItemView);
}

export async function getLearningItem(learnerId: string, itemId: string): Promise<LearningItemView | null> {
  const items = await listLearningItems(learnerId);
  return items.find((item) => item.id === itemId) ?? null;
}

export async function deleteLearningItem(learnerId: string, itemId: string): Promise<boolean> {
  await ensureDemoData();
  return repositoryFor(learnerId).deleteItem(learnerId, itemId);
}

export async function suppressLearningItem(learnerId: string, itemId: string): Promise<boolean> {
  await ensureDemoData();
  return repositoryFor(learnerId).suppressItem(learnerId, itemId);
}

export async function getPreferences(learnerId: string, access: "request" | "service" = "request"): Promise<{ mode: CoachingMode; depth: CoachingDepth }> {
  const requestClient = access === "request" ? await createRequestSupabaseClient() : null;
  if (requestClient) {
    const { data, error } = await requestClient.from("learner_preferences").select("coaching_mode, coaching_depth").eq("learner_id", learnerId).maybeSingle();
    if (error) throw new Error(`Could not read preferences: ${error.message}`);
    return { mode: (data?.coaching_mode as CoachingMode | undefined) ?? "on", depth: (data?.coaching_depth as CoachingDepth | undefined) ?? "balanced" };
  }
  const service = createServiceSupabaseClient();
  if (service) {
    const { data, error } = await service.from("learner_preferences").select("coaching_mode, coaching_depth").eq("learner_id", learnerId).maybeSingle();
    if (error) throw new Error(`Could not read preferences: ${error.message}`);
    return { mode: (data?.coaching_mode as CoachingMode | undefined) ?? "on", depth: (data?.coaching_depth as CoachingDepth | undefined) ?? "balanced" };
  }
  await ensureDemoData();
  return getState().preferences.get(learnerId) ?? { mode: "on", depth: "balanced" };
}

export async function savePreferences(learnerId: string, preferences: { mode: CoachingMode; depth: CoachingDepth }): Promise<void> {
  const service = createServiceSupabaseClient();
  if (service) {
    const { error } = await service.from("learner_preferences").upsert({ learner_id: learnerId, coaching_mode: preferences.mode, coaching_depth: preferences.depth });
    if (error) throw new Error(`Could not save preferences: ${error.message}`);
    return;
  }
  await ensureDemoData();
  getState().preferences.set(learnerId, preferences);
}

export async function getSessionContext(learnerId: string): Promise<SessionContext> {
  const preferences = await getPreferences(learnerId, "service");
  await ensureDemoData();
  return {
    schemaVersion: 1,
    policyVersion: "1.0.0",
    mode: preferences.mode,
    depth: preferences.depth,
    suppressedKeyHashes: await repositoryFor(learnerId).listSuppressedKeyHashes(learnerId),
  };
}

export async function listAgentTokens(learnerId: string): Promise<Array<Omit<TokenRecord, "tokenHash">>> {
  const requestClient = await createRequestSupabaseClient();
  if (requestClient) {
    const { data, error } = await requestClient.from("agent_tokens").select("id, learner_id, name, token_hint, scopes, last_used_at, revoked_at, expires_at, installation_id, device_name, agent_kinds, created_at").eq("learner_id", learnerId).is("revoked_at", null).order("created_at", { ascending: false });
    if (error) throw new Error(`Could not list Agent Tokens: ${error.message}`);
    return (data as Array<{ id: string; learner_id: string; name: string; token_hint: string; scopes: TokenRecord["scopes"]; last_used_at: string | null; revoked_at: string | null; expires_at: string | null; installation_id: string | null; device_name: string | null; agent_kinds: string[] | null; created_at: string }>).map((row) => ({ id: row.id, learnerId: row.learner_id, name: row.name, tokenHint: row.token_hint, scopes: row.scopes, lastUsedAt: row.last_used_at, revokedAt: row.revoked_at, expiresAt: row.expires_at, installationId: row.installation_id, deviceName: row.device_name, agentKinds: row.agent_kinds, createdAt: row.created_at }));
  }
  const service = createServiceSupabaseClient();
  if (service) {
    const { data, error } = await service.from("agent_tokens").select("id, learner_id, name, token_hint, scopes, last_used_at, revoked_at, expires_at, installation_id, device_name, agent_kinds, created_at").eq("learner_id", learnerId).is("revoked_at", null).order("created_at", { ascending: false });
    if (error) throw new Error(`Could not list Agent Tokens: ${error.message}`);
    return (data as Array<{ id: string; learner_id: string; name: string; token_hint: string; scopes: TokenRecord["scopes"]; last_used_at: string | null; revoked_at: string | null; expires_at: string | null; installation_id: string | null; device_name: string | null; agent_kinds: string[] | null; created_at: string }>).map((row) => ({ id: row.id, learnerId: row.learner_id, name: row.name, tokenHint: row.token_hint, scopes: row.scopes, lastUsedAt: row.last_used_at, revokedAt: row.revoked_at, expiresAt: row.expires_at, installationId: row.installation_id, deviceName: row.device_name, agentKinds: row.agent_kinds, createdAt: row.created_at }));
  }
  await ensureDemoData();
  return [...getState().tokens.values()]
    .filter((token) => token.learnerId === learnerId && token.revokedAt === null)
    .map(({ tokenHash: _tokenHash, ...safe }) => safe);
}

export async function createAgentToken(learnerId: string, name: string): Promise<{ token: string; record: Omit<TokenRecord, "tokenHash"> }> {
  const service = createServiceSupabaseClient();
  if (service) {
    const { count, error: countError } = await service.from("agent_tokens").select("id", { count: "exact", head: true }).eq("learner_id", learnerId).is("revoked_at", null);
    if (countError) throw new Error(`Could not check Agent Token quota: ${countError.message}`);
    if ((count ?? 0) >= 5) throw new Error("Maximum active device count reached.");
    const generated = generateAgentToken();
    const record: TokenRecord = {
      id: crypto.randomUUID(), learnerId, name: name.trim(), tokenHash: generated.tokenHash, tokenHint: generated.hint,
      scopes: ["context:read", "learning:write"], lastUsedAt: null, revokedAt: null, expiresAt: null, createdAt: new Date().toISOString(),
    };
    const { error } = await service.from("agent_tokens").insert({ id: record.id, learner_id: record.learnerId, name: record.name, token_hash: record.tokenHash, token_hint: record.tokenHint, scopes: record.scopes });
    if (error) throw new Error(`Could not create Agent Token: ${error.message}`);
    const { tokenHash: _tokenHash, ...safe } = record;
    return { token: generated.token, record: safe };
  }
  await ensureDemoData();
  const generated = generateAgentToken();
  const record: TokenRecord = {
    id: crypto.randomUUID(),
    learnerId,
    name: name.trim(),
    tokenHash: generated.tokenHash,
    tokenHint: generated.hint,
    scopes: ["context:read", "learning:write"],
    lastUsedAt: null,
    revokedAt: null,
    expiresAt: null,
    createdAt: new Date().toISOString(),
  };
  getState().tokens.set(record.id, record);
  const { tokenHash: _tokenHash, ...safe } = record;
  return { token: generated.token, record: safe };
}

export async function revokeAgentToken(learnerId: string, tokenId: string): Promise<boolean> {
  const service = createServiceSupabaseClient();
  if (service) {
    const { data, error } = await service.from("agent_tokens").update({ revoked_at: new Date().toISOString() }).eq("id", tokenId).eq("learner_id", learnerId).is("revoked_at", null).select("id");
    if (error) throw new Error(`Could not revoke Agent Token: ${error.message}`);
    return (data as Array<{ id: string }>).length > 0;
  }
  await ensureDemoData();
  const token = getState().tokens.get(tokenId);
  if (!token || token.learnerId !== learnerId || token.revokedAt !== null) return false;
  getState().tokens.set(tokenId, { ...token, revokedAt: new Date().toISOString() });
  return true;
}

export async function findAgentToken(tokenHash: string): Promise<TokenRecord | null> {
  const service = createServiceSupabaseClient();
  if (service) {
    const { data, error } = await service.from("agent_tokens").select("id, learner_id, name, token_hash, token_hint, scopes, last_used_at, revoked_at, created_at, expires_at, installation_id, device_name, agent_kinds").eq("token_hash", tokenHash).maybeSingle();
    if (error) throw new Error(`Could not verify Agent Token: ${error.message}`);
    if (!data || data.revoked_at || (data.expires_at && data.expires_at < new Date().toISOString())) return null;
    return { id: data.id, learnerId: data.learner_id, name: data.name, tokenHash: data.token_hash, tokenHint: data.token_hint, scopes: data.scopes, lastUsedAt: data.last_used_at, revokedAt: data.revoked_at, expiresAt: data.expires_at, installationId: data.installation_id, deviceName: data.device_name, agentKinds: data.agent_kinds, createdAt: data.created_at };
  }
  await ensureDemoData();
  const token = [...getState().tokens.values()].find((entry) => entry.tokenHash === tokenHash);
  if (!token || token.revokedAt !== null || (token.lastUsedAt && token.lastUsedAt < new Date(Date.now() - 1000 * 60 * 60 * 24 * 365).toISOString())) return null;
  return token;
}

export async function touchAgentToken(tokenId: string): Promise<void> {
  const service = createServiceSupabaseClient();
  if (service) {
    await service.from("agent_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", tokenId);
    return;
  }
  const token = getState().tokens.get(tokenId);
  if (token) getState().tokens.set(tokenId, { ...token, lastUsedAt: new Date().toISOString() });
}
