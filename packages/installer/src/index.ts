import { copyFile, mkdir, readFile, readdir, rm, writeFile, access } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { dirname, join, relative } from "node:path";
import { homedir } from "node:os";
import { COACHING_POLICY, POLICY_VERSION } from "@coachline/coaching-policy";

export type AgentKind = "codex" | "claude_code" | "opencode";
export type InstallScope = "global" | "project";

export type InstallOptions = {
  scope: InstallScope;
  projectRoot?: string;
  homeDirectory?: string;
  endpointUrl: string;
  agentToken: string;
};

export type UpdateOptions = {
  scope: InstallScope;
  projectRoot?: string;
  homeDirectory?: string;
  endpointUrl?: string;
  agentToken?: string;
};

export type DetectionResult = {
  agentKind: AgentKind;
  detected: boolean;
  paths: string[];
};

export type AdapterStatus = {
  agentKind: AgentKind;
  scope: InstallScope;
  installed: boolean;
  manifestPath: string;
  managedFiles: string[];
};

export type InstallReceipt = {
  agentKind: AgentKind;
  scope: InstallScope;
  manifestPath: string;
  managedFiles: string[];
  backupFiles: string[];
  tokenHint: string;
  policyVersion: string;
};

export interface AgentAdapter {
  readonly agentKind: AgentKind;
  detect(): Promise<DetectionResult>;
  install(options: InstallOptions): Promise<InstallReceipt>;
  status(scope: InstallScope, options?: Pick<InstallOptions, "projectRoot" | "homeDirectory">): Promise<AdapterStatus>;
  update(options: UpdateOptions): Promise<InstallReceipt>;
  uninstall(scope: InstallScope, options?: Pick<InstallOptions, "projectRoot" | "homeDirectory">): Promise<void>;
}

type HostPaths = {
  hostDirectory: string;
  instructionPath: string;
  configPath: string;
  installDirectory: string;
  manifestPath: string;
  backupDirectory: string;
};

type Manifest = {
  version: 1 | 2;
  agentKind: AgentKind;
  scope: InstallScope;
  policyVersion: string;
  managedFiles: string[];
  backups: Record<string, string | null>;
  configType: "toml" | "json";
  configSection?: "mcpServers" | "mcp";
  createdAt: string;
  updatedAt: string;
  endpointUrl?: string;
  tokenHint?: string;
};

const markers = (agentKind: AgentKind) => ({
  start: `<!-- COACHLINE:${agentKind}:BEGIN -->`,
  end: `<!-- COACHLINE:${agentKind}:END -->`,
});

const execFileAsync = promisify(execFile);

async function commandAvailable(command: string): Promise<boolean> {
  try {
    await execFileAsync(process.platform === "win32" ? "where.exe" : "which", [command]);
    return true;
  } catch {
    return false;
  }
}

function tokenHint(token: string): string {
  return token.length > 12 ? `${token.slice(0, 8)}...${token.slice(-4)}` : "configured";
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function exists(path: string): Promise<boolean> {
  try { await access(path); return true; } catch { return false; }
}

function scopeBase(options: Pick<InstallOptions, "scope" | "projectRoot" | "homeDirectory">): string {
  if (options.scope === "project") return options.projectRoot ?? process.cwd();
  return options.homeDirectory ?? homedir();
}

function pathsFor(agentKind: AgentKind, options: Pick<InstallOptions, "scope" | "projectRoot" | "homeDirectory">): HostPaths {
  const base = scopeBase(options);
  const hostDirectory = join(base, agentKind === "codex" ? ".codex" : agentKind === "claude_code" ? ".claude" : ".opencode");
  const instructionPath = join(hostDirectory, agentKind === "claude_code" ? "CLAUDE.md" : "AGENTS.md");
  const configPath = join(hostDirectory, agentKind === "codex" ? "config.toml" : agentKind === "claude_code" ? "settings.json" : "opencode.json");
  const installDirectory = join(hostDirectory, "coachline");
  return { hostDirectory, instructionPath, configPath, installDirectory, manifestPath: join(installDirectory, "manifest.json"), backupDirectory: join(installDirectory, "backups") };
}

function upsertMarkedBlock(original: string, start: string, end: string, block: string): string {
  const startIndex = original.indexOf(start);
  const endIndex = original.indexOf(end, startIndex + start.length);
  if (startIndex >= 0 && endIndex >= 0) return `${original.slice(0, startIndex)}${block}${original.slice(endIndex + end.length)}`;
  const separator = original.trim().length > 0 ? "\n\n" : "";
  return `${original.trimEnd()}${separator}${block}\n`;
}

function removeMarkedBlock(original: string, start: string, end: string): string {
  const startIndex = original.indexOf(start);
  const endIndex = original.indexOf(end, startIndex + start.length);
  if (startIndex < 0 || endIndex < 0) return original;
  return `${original.slice(0, startIndex).trimEnd()}${original.slice(endIndex + end.length)}`.trimEnd() + (original.endsWith("\n") ? "\n" : "");
}

function tomlBlock(endpointUrl: string, agentToken: string): string {
  return `# COACHLINE:BEGIN\n[mcp_servers.coachline]\nurl = ${JSON.stringify(endpointUrl)}\nheaders = { Authorization = ${JSON.stringify(`Bearer ${agentToken}`)} }\n# COACHLINE:END`;
}

function upsertToml(original: string, endpointUrl: string, agentToken: string): string {
  const block = tomlBlock(endpointUrl, agentToken);
  const start = "# COACHLINE:BEGIN";
  const end = "# COACHLINE:END";
  const startIndex = original.indexOf(start);
  const endIndex = original.indexOf(end, startIndex + start.length);
  if (startIndex >= 0 && endIndex >= 0) return `${original.slice(0, startIndex)}${block}${original.slice(endIndex + end.length)}`;
  return `${original.trimEnd()}${original.trim().length ? "\n\n" : ""}${block}\n`;
}

function removeToml(original: string): string {
  const start = "# COACHLINE:BEGIN";
  const end = "# COACHLINE:END";
  const startIndex = original.indexOf(start);
  const endIndex = original.indexOf(end, startIndex + start.length);
  if (startIndex < 0 || endIndex < 0) return original;
  return `${original.slice(0, startIndex).trimEnd()}${original.slice(endIndex + end.length)}`.trimEnd() + (original.endsWith("\n") ? "\n" : "");
}

function jsonConfigWithMcp(original: string, section: "mcpServers" | "mcp", endpointUrl: string, agentToken: string): string {
  const parsed = original.trim() ? JSON.parse(original) as unknown : {};
  if (!isObject(parsed)) throw new Error("Host JSON config must contain an object at the root.");
  const existingSection = parsed[section];
  if (existingSection !== undefined && !isObject(existingSection)) throw new Error(`Host config field ${section} must be an object.`);
  parsed[section] = { ...(isObject(existingSection) ? existingSection : {}), coachline: { type: "remote", url: endpointUrl, headers: { Authorization: `Bearer ${agentToken}` } } };
  return `${JSON.stringify(parsed, null, 2)}\n`;
}

function removeJsonMcp(original: string, section: "mcpServers" | "mcp"): string {
  if (!original.trim()) return original;
  const parsed = JSON.parse(original) as unknown;
  if (!isObject(parsed) || !isObject(parsed[section])) return original;
  delete parsed[section].coachline;
  if (Object.keys(parsed[section]).length === 0) delete parsed[section];
  return `${JSON.stringify(parsed, null, 2)}\n`;
}

async function readText(path: string): Promise<string> {
  return (await exists(path)) ? readFile(path, "utf8") : "";
}

async function ensureBackup(path: string, backupPath: string, manifest: Manifest): Promise<void> {
  if (Object.prototype.hasOwnProperty.call(manifest.backups, path)) return;
  if (await exists(path)) {
    await mkdir(dirname(backupPath), { recursive: true });
    await copyFile(path, backupPath);
    manifest.backups[path] = backupPath;
  } else {
    manifest.backups[path] = null;
  }
}

async function writeFileSafe(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, "utf8");
}

async function loadManifest(paths: HostPaths): Promise<Manifest | null> {
  if (!(await exists(paths.manifestPath))) return null;
  const parsed = JSON.parse(await readFile(paths.manifestPath, "utf8")) as Manifest;
  if (parsed.version !== 1 && parsed.version !== 2) throw new Error(`Unsupported Coachline manifest version in ${paths.manifestPath}`);
  return parsed;
}

async function writeManifest(paths: HostPaths, manifest: Manifest): Promise<void> {
  await writeFileSafe(paths.manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
}

export class FileAgentAdapter implements AgentAdapter {
  constructor(public readonly agentKind: AgentKind) {}

  async detect(): Promise<DetectionResult> {
    const globalOptions = { scope: "global" as const };
    const paths = pathsFor(this.agentKind, globalOptions);
    const candidates = [paths.instructionPath, paths.configPath, paths.manifestPath];
    const command = this.agentKind === "codex" ? "codex" : this.agentKind === "claude_code" ? "claude" : "opencode";
    const detected = (await Promise.all(candidates.map(exists))).some(Boolean) || await commandAvailable(command);
    return { agentKind: this.agentKind, detected, paths: candidates };
  }

  async install(options: InstallOptions): Promise<InstallReceipt> {
    const paths = pathsFor(this.agentKind, options);
    const existing = await loadManifest(paths);
    const manifest: Manifest = existing ?? { version: 2, agentKind: this.agentKind, scope: options.scope, policyVersion: POLICY_VERSION, managedFiles: [], backups: {}, configType: this.agentKind === "codex" ? "toml" : "json", ...(this.agentKind === "claude_code" ? { configSection: "mcpServers" as const } : this.agentKind === "opencode" ? { configSection: "mcp" as const } : {}), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    manifest.version = 2;
    await mkdir(paths.installDirectory, { recursive: true });
    await writeFileSafe(join(paths.installDirectory, "policy.md"), `${COACHING_POLICY.trim()}\n`);

    const marker = markers(this.agentKind);
    const policyReference = `Read and follow the Coachline policy in ${join(paths.installDirectory, "policy.md")} before handling an Eligible Prompt. Show at most one Coaching Line. If a Learning Focus is shown, immediately call the configured Coachline MCP server's record_learning_event tool with the displayed focus, minimal source excerpt, answer, explanation, example, category, focus type, schema version 1, a unique idempotencyKey for this turn, the current ${this.agentKind} agentKind, and current coachingDepth. Reuse that idempotencyKey on retry. If the MCP call fails, continue the requested coding work and do not block the Learner.`;
    const instruction = upsertMarkedBlock(await readText(paths.instructionPath), marker.start, marker.end, `${marker.start}\n${policyReference}\n${marker.end}`);
    await ensureBackup(paths.instructionPath, join(paths.backupDirectory, "instruction.backup"), manifest);
    await writeFileSafe(paths.instructionPath, instruction);

    const configBefore = await readText(paths.configPath);
    const configAfter = this.agentKind === "codex" ? upsertToml(configBefore, options.endpointUrl, options.agentToken) : jsonConfigWithMcp(configBefore, manifest.configSection!, options.endpointUrl, options.agentToken);
    await ensureBackup(paths.configPath, join(paths.backupDirectory, "host-config.backup"), manifest);
    await writeFileSafe(paths.configPath, configAfter);
    manifest.managedFiles = [paths.instructionPath, paths.configPath, join(paths.installDirectory, "policy.md")];
    manifest.endpointUrl = options.endpointUrl;
    manifest.tokenHint = tokenHint(options.agentToken);
    manifest.updatedAt = new Date().toISOString();
    await writeManifest(paths, manifest);
    return { agentKind: this.agentKind, scope: options.scope, manifestPath: paths.manifestPath, managedFiles: manifest.managedFiles, backupFiles: Object.values(manifest.backups).filter((value): value is string => value !== null), tokenHint: tokenHint(options.agentToken), policyVersion: POLICY_VERSION };
  }

  async update(options: UpdateOptions): Promise<InstallReceipt> {
    if (options.agentToken && options.endpointUrl) return this.install({ ...options, endpointUrl: options.endpointUrl, agentToken: options.agentToken });
    const paths = pathsFor(this.agentKind, options);
    const manifest = await loadManifest(paths);
    if (!manifest) throw new Error(`${this.agentKind} is not connected in ${options.scope} scope.`);
    await writeFileSafe(join(paths.installDirectory, "policy.md"), `${COACHING_POLICY.trim()}\n`);
    manifest.version = 2;
    manifest.updatedAt = new Date().toISOString();
    await writeManifest(paths, manifest);
    return { agentKind: this.agentKind, scope: options.scope, manifestPath: paths.manifestPath, managedFiles: manifest.managedFiles, backupFiles: Object.values(manifest.backups).filter((value): value is string => value !== null), tokenHint: manifest.tokenHint ?? "configured", policyVersion: POLICY_VERSION };
  }

  async status(scope: InstallScope, options: Pick<InstallOptions, "projectRoot" | "homeDirectory"> = {}): Promise<AdapterStatus> {
    const paths = pathsFor(this.agentKind, { scope, ...options });
    const manifest = await loadManifest(paths);
    return { agentKind: this.agentKind, scope, installed: manifest !== null, manifestPath: paths.manifestPath, managedFiles: manifest?.managedFiles ?? [] };
  }

  async uninstall(scope: InstallScope, options: Pick<InstallOptions, "projectRoot" | "homeDirectory"> = {}): Promise<void> {
    const paths = pathsFor(this.agentKind, { scope, ...options });
    const manifest = await loadManifest(paths);
    if (!manifest) return;
    const instructionOriginal = await readText(paths.instructionPath);
    const marker = markers(this.agentKind);
    const instructionAfter = removeMarkedBlock(instructionOriginal, marker.start, marker.end);
    const instructionBackup = manifest.backups[paths.instructionPath];
    if (instructionBackup && instructionAfter.trim() === "") await copyFile(instructionBackup, paths.instructionPath);
    else if (instructionAfter.trim()) await writeFileSafe(paths.instructionPath, instructionAfter);
    else await rm(paths.instructionPath, { force: true });

    const configOriginal = await readText(paths.configPath);
    const configAfter = this.agentKind === "codex" ? removeToml(configOriginal) : removeJsonMcp(configOriginal, manifest.configSection!);
    const configBackup = manifest.backups[paths.configPath];
    if (configBackup && configAfter.trim() === "") await copyFile(configBackup, paths.configPath);
    else if (configAfter.trim()) await writeFileSafe(paths.configPath, configAfter);
    else await rm(paths.configPath, { force: true });
    await rm(join(paths.installDirectory, "policy.md"), { force: true });
    await rm(paths.manifestPath, { force: true });
    if (await exists(paths.backupDirectory) && (await readdir(paths.backupDirectory)).length === 0) await rm(paths.backupDirectory, { force: true });
    if (await exists(paths.installDirectory) && (await readdir(paths.installDirectory)).length === 0) await rm(paths.installDirectory, { force: true });
  }
}

export function createAgentAdapter(agentKind: AgentKind): AgentAdapter {
  return new FileAgentAdapter(agentKind);
}

export function createAllAdapters(): AgentAdapter[] {
  return (["codex", "claude_code", "opencode"] as const).map((agentKind) => new FileAgentAdapter(agentKind));
}
