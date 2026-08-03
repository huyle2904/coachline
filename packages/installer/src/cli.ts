#!/usr/bin/env node
import { createAgentAdapter, type AgentKind, type InstallScope } from "./index.js";

function flag(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

function agents(value: string | undefined): AgentKind[] {
  const values = (value ?? "codex,claude_code,opencode").split(",").map((item) => item.trim()).filter(Boolean);
  if (values.some((item) => !["codex", "claude_code", "opencode"].includes(item))) throw new Error("Unknown agent. Use codex, claude_code, or opencode.");
  return values as AgentKind[];
}

async function main() {
  const [command = "help", ...args] = process.argv.slice(2);
  const selectedAgents = agents(flag(args, "--agents"));
  const scope = (flag(args, "--scope") ?? "global") as InstallScope;
  if (scope !== "global" && scope !== "project") throw new Error("Scope must be global or project.");
  const common = { scope, projectRoot: flag(args, "--project-root"), endpointUrl: flag(args, "--url") ?? process.env.COACHLINE_URL, agentToken: flag(args, "--token") ?? process.env.COACHLINE_AGENT_TOKEN };
  if (["setup", "update"].includes(command) && (!common.endpointUrl || !common.agentToken)) throw new Error("Setup requires --url and --token, or COACHLINE_URL and COACHLINE_AGENT_TOKEN.");
  for (const agentKind of selectedAgents) {
    const adapter = createAgentAdapter(agentKind);
    if (command === "setup" || command === "update") {
      const installOptions = { scope, ...(common.projectRoot ? { projectRoot: common.projectRoot } : {}), endpointUrl: common.endpointUrl!, agentToken: common.agentToken! };
      const receipt = command === "setup" ? await adapter.install(installOptions) : await adapter.update(installOptions);
      console.log(`${agentKind}: installed ${receipt.managedFiles.length} managed files (${receipt.tokenHint})`);
    } else if (command === "status") {
      console.log(JSON.stringify(await adapter.status(scope, common.projectRoot ? { projectRoot: common.projectRoot } : {}), null, 2));
    } else if (command === "uninstall") {
      await adapter.uninstall(scope, common.projectRoot ? { projectRoot: common.projectRoot } : {});
      console.log(`${agentKind}: uninstalled Coachline artifacts`);
    } else {
      console.log("Usage: coachline setup|status|update|uninstall [--agents codex,claude_code,opencode] [--scope global|project] [--url URL] [--token TOKEN]");
      return;
    }
  }
}

main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
