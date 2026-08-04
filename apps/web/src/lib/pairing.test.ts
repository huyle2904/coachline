import { describe, expect, it } from "vitest";
import { hashDeviceCode, normalizePairingInput } from "./pairing";
import { safeInternalPath } from "./redirect";

describe("agent pairing", () => {
  it("hashes device codes without returning the raw value", () => {
    const value = hashDeviceCode("device-secret");
    expect(value).toMatch(/^[a-f0-9]{64}$/u);
    expect(value).not.toContain("device-secret");
  });

  it("normalizes device metadata and rejects empty agent lists", () => {
    expect(normalizePairingInput({
      installationId: "00000000-0000-4000-8000-000000000001",
      deviceName: "  Laptop  ",
      agentKinds: ["codex", "codex"],
      scope: "global",
    })).toMatchObject({ deviceName: "Laptop", agentKinds: ["codex"] });

    expect(() => normalizePairingInput({
      installationId: "00000000-0000-4000-8000-000000000001",
      deviceName: "Laptop",
      agentKinds: [],
      scope: "global",
    })).toThrow("At least one supported agent");
  });
});

describe("OAuth return paths", () => {
  it("allows internal paths but rejects open redirects", () => {
    expect(safeInternalPath("/connect?code=ABCD-EFGH")).toBe("/connect?code=ABCD-EFGH");
    expect(safeInternalPath("https://evil.example")).toBe("/library");
    expect(safeInternalPath("//evil.example")).toBe("/library");
  });
});
