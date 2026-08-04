import { createHmac, createHash, randomBytes, randomUUID } from "node:crypto";
import { generateAgentToken } from "@coachline/learning-core";
import type { AgentKind } from "@coachline/contracts";
import { createServiceSupabaseClient } from "./supabase";

export const PAIRING_TTL_SECONDS = 600;
export const PAIRING_POLL_SECONDS = 3;

const userCodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type PairingScope = "global" | "project";

export type PairingStartInput = {
  installationId: string;
  deviceName: string;
  agentKinds: AgentKind[];
  scope: PairingScope;
};

export type PairingStartResult = {
  deviceCode: string;
  userCode: string;
  verificationUriComplete: string;
  expiresIn: number;
  interval: number;
};

export type PairingExchangeResult =
  | { status: "pending" }
  | { status: "issued"; token: string; tokenHint: string }
  | { status: "denied" }
  | { status: "expired" }
  | { status: "consumed" }
  | { status: "invalid" }
  | { status: "token_quota" };

export type PairingDetails = {
  userCode: string;
  deviceName: string;
  agentKinds: AgentKind[];
  scope: PairingScope;
  status: "pending" | "approved" | "denied" | "consumed";
  expiresAt: string;
};

function service() {
  const client = createServiceSupabaseClient();
  if (!client) throw new Error("Supabase service configuration is required for agent pairing.");
  return client;
}

function pairingSecret(): string {
  const configured = process.env.PAIRING_HMAC_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV !== "production") return "coachline-local-pairing-secret";
  throw new Error("PAIRING_HMAC_SECRET is not configured.");
}

function hashWithSecret(value: string): string {
  return createHmac("sha256", pairingSecret()).update(value, "utf8").digest("hex");
}

export function hashDeviceCode(deviceCode: string): string {
  return createHash("sha256").update(deviceCode, "utf8").digest("hex");
}

export function requesterHash(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const address = forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
  return hashWithSecret(address);
}

export function normalizePairingInput(input: PairingStartInput): PairingStartInput {
  const deviceName = input.deviceName.trim().slice(0, 100);
  if (!deviceName) throw new Error("Device name is required.");
  if (!/^[0-9a-f-]{36}$/iu.test(input.installationId)) throw new Error("installationId must be a UUID.");
  if (input.scope !== "global" && input.scope !== "project") throw new Error("scope must be global or project.");
  const agentKinds = [...new Set(input.agentKinds)];
  if (agentKinds.length === 0 || agentKinds.some((kind) => !["codex", "claude_code", "opencode"].includes(kind))) {
    throw new Error("At least one supported agent is required.");
  }
  return { installationId: input.installationId, deviceName, agentKinds, scope: input.scope };
}

function createUserCode(): string {
  const bytes = randomBytes(8);
  let value = "";
  for (const byte of bytes) value += userCodeAlphabet[byte % userCodeAlphabet.length];
  return `${value.slice(0, 4)}-${value.slice(4, 8)}`;
}

export async function startAgentPairing(request: Request, rawInput: PairingStartInput): Promise<PairingStartResult> {
  const input = normalizePairingInput(rawInput);
  const client = service();
  const requester = requesterHash(request);
  const now = new Date();
  const expiry = new Date(now.getTime() + PAIRING_TTL_SECONDS * 1_000);
  const recentSince = new Date(now.getTime() - 60 * 60 * 1_000).toISOString();

  await client.from("agent_pairings").delete().eq("status", "pending").lt("expires_at", now.toISOString());
  const { count: recentCount, error: recentError } = await client
    .from("agent_pairings")
    .select("id", { count: "exact", head: true })
    .eq("requester_hash", requester)
    .gte("created_at", recentSince);
  if (recentError) throw new Error(`Could not check pairing rate limit: ${recentError.message}`);
  if ((recentCount ?? 0) >= 10) throw new Error("Too many pairing attempts. Try again later.");

  const { count: pendingCount, error: pendingError } = await client
    .from("agent_pairings")
    .select("id", { count: "exact", head: true })
    .eq("requester_hash", requester)
    .in("status", ["pending", "approved"])
    .gte("expires_at", now.toISOString());
  if (pendingError) throw new Error(`Could not check pending pairings: ${pendingError.message}`);
  if ((pendingCount ?? 0) >= 5) throw new Error("Too many pending pairings. Finish or wait for one to expire.");

  const deviceCode = randomBytes(32).toString("base64url");
  const userCode = createUserCode();
  const { error } = await client.from("agent_pairings").insert({
    id: randomUUID(),
    device_code_hash: hashDeviceCode(deviceCode),
    user_code: userCode,
    installation_id: input.installationId,
    device_name: input.deviceName,
    agent_kinds: input.agentKinds,
    scope: input.scope,
    requester_hash: requester,
    status: "pending",
    expires_at: expiry.toISOString(),
  });
  if (error) throw new Error(`Could not start pairing: ${error.message}`);

  const appBaseUrl = (process.env.APP_BASE_URL?.trim() || new URL(request.url).origin).replace(/\/$/u, "");
  return {
    deviceCode,
    userCode,
    verificationUriComplete: `${appBaseUrl}/connect?code=${encodeURIComponent(userCode)}`,
    expiresIn: PAIRING_TTL_SECONDS,
    interval: PAIRING_POLL_SECONDS,
  };
}

export async function approveAgentPairing(userCode: string, learnerId: string): Promise<{ status: "approved" | "already_approved" | "expired" | "denied" | "consumed" | "invalid"; deviceName?: string; agentKinds?: AgentKind[]; scope?: PairingScope }> {
  const client = service();
  const { data: pairing, error } = await client.from("agent_pairings").select("id, learner_id, device_name, agent_kinds, scope, status, expires_at").eq("user_code", userCode.trim().toUpperCase()).maybeSingle();
  if (error) throw new Error(`Could not read pairing: ${error.message}`);
  if (!pairing) return { status: "invalid" };
  if (new Date(pairing.expires_at).getTime() <= Date.now()) return { status: "expired" };
  if (pairing.status === "consumed") return { status: "consumed" };
  if (pairing.status === "denied") return { status: "denied" };
  if (pairing.status === "approved") return pairing.learner_id === learnerId ? { status: "already_approved", deviceName: pairing.device_name, agentKinds: pairing.agent_kinds as AgentKind[], scope: pairing.scope as PairingScope } : { status: "denied" };
  const { data: updated, error: updateError } = await client.from("agent_pairings").update({ learner_id: learnerId, status: "approved", approved_at: new Date().toISOString() }).eq("id", pairing.id).eq("status", "pending").select("device_name, agent_kinds, scope").maybeSingle();
  if (updateError) throw new Error(`Could not approve pairing: ${updateError.message}`);
  if (!updated) return { status: "invalid" };
  return { status: "approved", deviceName: updated.device_name, agentKinds: updated.agent_kinds as AgentKind[], scope: updated.scope as PairingScope };
}

export async function getAgentPairing(userCode: string): Promise<PairingDetails | null> {
  const client = service();
  const { data, error } = await client.from("agent_pairings").select("user_code, device_name, agent_kinds, scope, status, expires_at").eq("user_code", userCode.trim().toUpperCase()).maybeSingle();
  if (error) throw new Error(`Could not read pairing details: ${error.message}`);
  if (!data) return null;
  return {
    userCode: data.user_code,
    deviceName: data.device_name,
    agentKinds: data.agent_kinds as AgentKind[],
    scope: data.scope as PairingScope,
    status: data.status as PairingDetails["status"],
    expiresAt: data.expires_at,
  };
}

export async function denyAgentPairing(userCode: string, learnerId: string): Promise<boolean> {
  const client = service();
  const { data, error } = await client.from("agent_pairings").update({ status: "denied" }).eq("user_code", userCode.trim().toUpperCase()).eq("learner_id", learnerId).in("status", ["pending", "approved"]).select("id").maybeSingle();
  if (error) throw new Error(`Could not deny pairing: ${error.message}`);
  return Boolean(data);
}

export async function exchangeAgentPairing(deviceCode: string): Promise<PairingExchangeResult> {
  if (!deviceCode.trim()) return { status: "invalid" };
  const client = service();
  const generated = generateAgentToken();
  const tokenId = randomUUID();
  const { data, error } = await client.rpc("exchange_agent_pairing", {
    p_device_code_hash: hashDeviceCode(deviceCode.trim()),
    p_token_id: tokenId,
    p_token_hash: generated.tokenHash,
    p_token_hint: generated.hint,
  });
  if (error) throw new Error(`Could not exchange pairing: ${error.message}`);
  const status = (data as { status?: PairingExchangeResult["status"] } | null)?.status;
  if (status === "issued") return { status, token: generated.token, tokenHint: generated.hint };
  if (status === "pending" || status === "denied" || status === "expired" || status === "consumed" || status === "token_quota") return { status };
  return { status: "invalid" };
}
