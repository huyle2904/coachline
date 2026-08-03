import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FileAgentAdapter } from "./index.js";

describe("safe agent installer", () => {
  it("preserves existing JSON config and removes only Coachline on uninstall", async () => {
    const home = await mkdtemp(join(tmpdir(), "coachline-installer-"));
    const configPath = join(home, ".claude", "settings.json");
    await mkdir(join(home, ".claude"), { recursive: true });
    await writeFile(configPath, '{\n  "permissions": {"allow": ["Read"]},\n  "mcpServers": {"existing": {"type": "remote", "url": "https://example.test"}}\n}\n', "utf8");
    const adapter = new FileAgentAdapter("claude_code");
    const receipt = await adapter.install({ scope: "global", homeDirectory: home, endpointUrl: "https://coachline.test/api/mcp", agentToken: "cln_abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ123" });
    const installed = await readFile(configPath, "utf8");
    expect(installed).toContain('"existing"');
    expect(installed).toContain('"coachline"');
    expect(receipt.backupFiles.length).toBe(1);
    await adapter.uninstall("global", { homeDirectory: home });
    const restored = await readFile(configPath, "utf8");
    expect(restored).not.toContain('"coachline"');
    expect(restored).toContain('"existing"');
  });

  it("merges Codex TOML with a managed marker", async () => {
    const home = await mkdtemp(join(tmpdir(), "coachline-installer-"));
    const configPath = join(home, ".codex", "config.toml");
    await mkdir(join(home, ".codex"), { recursive: true });
    await writeFile(configPath, "model = \"gpt\"\n", "utf8");
    const adapter = new FileAgentAdapter("codex");
    await adapter.install({ scope: "global", homeDirectory: home, endpointUrl: "https://coachline.test/api/mcp", agentToken: "cln_abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ123" });
    const installed = await readFile(configPath, "utf8");
    expect(installed).toContain("model = \"gpt\"");
    expect(installed).toContain("# COACHLINE:BEGIN");
    await adapter.uninstall("global", { homeDirectory: home });
    expect(await readFile(configPath, "utf8")).toBe("model = \"gpt\"\n");
  });
});
