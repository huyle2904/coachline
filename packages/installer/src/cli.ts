#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { hostname } from "node:os";
import { dirname, join } from "node:path";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { createAgentAdapter, createAllAdapters, type AgentKind, type InstallScope } from "./index.js";

const DEFAULT_COACHLINE_URL = "https://coachline.vercel.app";

function flag(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function agents(value: string | undefined): AgentKind[] {
  const values = (value ?? "codex,claude_code,opencode").split(",").map((item) => item.trim()).filter(Boolean);
  if (values.some((item) => !["codex", "claude_code", "opencode"].includes(item))) throw new Error("Unknown agent. Use codex, claude_code, or opencode.");
  return values as AgentKind[];
}

function baseUrl(value: string): string {
  return value.trim().replace(/\/$/u, "");
}

function connectionPath(scope: InstallScope, projectRoot?: string): string {
  return scope === "project" ? join(projectRoot ?? process.cwd(), ".coachline", "connection.json") : join(homedir(), ".coachline", "connection.json");
}

async function installationId(scope: InstallScope, projectRoot?: string): Promise<string> {
  const path = connectionPath(scope, projectRoot);
  try {
    const parsed = JSON.parse(await readFile(path, "utf8")) as { installationId?: unknown };
    if (typeof parsed.installationId === "string" && /^[0-9a-f-]{36}$/iu.test(parsed.installationId)) return parsed.installationId;
  } catch {
    // Create a new installation record below.
  }
  const value = { installationId: randomUUID(), createdAt: new Date().toISOString() };
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  return value.installationId;
}

function openBrowser(url: string): Promise<boolean> {
  const command = process.platform === "win32" ? "explorer.exe" : process.platform === "darwin" ? "open" : "xdg-open";
  return new Promise((resolve) => {
    const child = spawn(command, [url], { detached: true, stdio: "ignore", windowsHide: true });
    child.once("error", () => resolve(false));
    child.once("spawn", () => {
      child.unref();
      resolve(true);
    });
  });
}

async function connectCommand(args: string[]): Promise<void> {
  const scope = (flag(args, "--scope") ?? "global") as InstallScope;
  if (scope !== "global" && scope !== "project") throw new Error("Scope must be global or project.");
  const projectRoot = flag(args, "--project-root");
  const endpointBase = baseUrl(flag(args, "--url") ?? DEFAULT_COACHLINE_URL);
  const explicitAgents = flag(args, "--agents");
  const selectedAgents = explicitAgents
    ? agents(explicitAgents)
    : (await Promise.all(createAllAdapters().map(async (adapter) => (await adapter.detect()).detected ? adapter.agentKind : null))).filter((value): value is AgentKind => value !== null);
  if (selectedAgents.length === 0) throw new Error("No supported Coding Agent was detected. Use --agents codex,claude_code,opencode to choose one.");

  const installation = await installationId(scope, projectRoot);
  const deviceName = flag(args, "--device-name") ?? `${hostname()} (${selectedAgents.join(", ")})`;
  const startResponse = await fetch(`${endpointBase}/api/pairings`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ installationId: installation, deviceName, agentKinds: selectedAgents, scope }),
  });
  const startBody = await startResponse.json().catch(() => null) as { deviceCode?: string; userCode?: string; verificationUriComplete?: string; expiresIn?: number; interval?: number; error?: string } | null;
  if (!startResponse.ok || !startBody?.deviceCode || !startBody.verificationUriComplete) throw new Error(startBody?.error ?? "Could not start Coachline connection.");

  console.log(`Open this URL to connect Coachline: ${startBody.verificationUriComplete}`);
  console.log(`Device code: ${startBody.userCode ?? "shown in the browser"}`);
  if (!(await openBrowser(startBody.verificationUriComplete))) console.log("The browser could not be opened automatically. Open the URL above manually.");

  const deadline = Date.now() + Number(startBody.expiresIn ?? 600) * 1_000;
  const interval = Math.max(1, Number(startBody.interval ?? 3)) * 1_000;
  let token: string | null = null;
  let tokenHint = "configured";
  while (Date.now() < deadline) {
    const response = await fetch(`${endpointBase}/api/pairings/exchange`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ deviceCode: startBody.deviceCode }),
    });
    const body = await response.json().catch(() => null) as { status?: string; token?: string; tokenHint?: string; error?: string } | null;
    if (response.status === 202) {
      await new Promise((resolve) => setTimeout(resolve, interval));
      continue;
    }
    if (!response.ok || body?.status !== "issued" || !body.token) throw new Error(body?.error ?? "Coachline connection was not approved.");
    token = body.token;
    tokenHint = body.tokenHint ?? tokenHint;
    break;
  }
  if (!token) throw new Error("Coachline connection timed out. Run connect again.");

  const failures: string[] = [];
  for (const agentKind of selectedAgents) {
    try {
      const receipt = await createAgentAdapter(agentKind).install({ scope, ...(projectRoot ? { projectRoot } : {}), endpointUrl: `${endpointBase}/api/mcp`, agentToken: token });
      console.log(`${agentKind}: connected (${receipt.tokenHint || tokenHint})`);
    } catch (error) {
      failures.push(`${agentKind}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (failures.length > 0) {
    await fetch(`${endpointBase}/api/agent-token/self`, { method: "DELETE", headers: { authorization: `Bearer ${token}` } }).catch(() => undefined);
    throw new Error(`Connection installation failed. ${failures.join("; ")}`);
  }
  console.log("Restart the Coding Agent and send a normal English software prompt to test Coachline.");
}

async function main() {
  const [command = "help", ...args] = process.argv.slice(2);
  if (command === "connect") {
    await connectCommand(args);
    return;
  }
  const selectedAgents = agents(flag(args, "--agents"));
  const scope = (flag(args, "--scope") ?? "global") as InstallScope;
  if (scope !== "global" && scope !== "project") throw new Error("Scope must be global or project.");
  const common = { scope, projectRoot: flag(args, "--project-root"), endpointUrl: flag(args, "--url") ?? process.env.COACHLINE_URL, agentToken: flag(args, "--token") ?? process.env.COACHLINE_AGENT_TOKEN };
  if (command === "setup" && (!common.endpointUrl || !common.agentToken)) throw new Error("Setup requires --url and --token, or COACHLINE_URL and COACHLINE_AGENT_TOKEN.");
  for (const agentKind of selectedAgents) {
    const adapter = createAgentAdapter(agentKind);
    if (command === "setup" || command === "update") {
      const installOptions = { scope, ...(common.projectRoot ? { projectRoot: common.projectRoot } : {}), endpointUrl: common.endpointUrl!, agentToken: common.agentToken! };
      const updateOptions = { scope, ...(common.projectRoot ? { projectRoot: common.projectRoot } : {}), ...(common.endpointUrl ? { endpointUrl: common.endpointUrl } : {}), ...(common.agentToken ? { agentToken: common.agentToken } : {}) };
      const receipt = command === "setup" ? await adapter.install(installOptions) : await adapter.update(updateOptions);
      console.log(`${agentKind}: installed ${receipt.managedFiles.length} managed files (${receipt.tokenHint})`);
    } else if (command === "status") {
      console.log(JSON.stringify(await adapter.status(scope, common.projectRoot ? { projectRoot: common.projectRoot } : {}), null, 2));
    } else if (command === "uninstall") {
      await adapter.uninstall(scope, common.projectRoot ? { projectRoot: common.projectRoot } : {});
      console.log(`${agentKind}: uninstalled Coachline artifacts`);
    } else {
      console.log("Usage: coachline connect|setup|status|update|uninstall [--agents codex,claude_code,opencode] [--scope global|project] [--url URL] [--token TOKEN]");
      return;
    }
  }
}

main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
