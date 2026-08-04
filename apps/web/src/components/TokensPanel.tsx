"use client";

import { useEffect, useState } from "react";

type Token = {
  id: string;
  name: string;
  tokenHint: string;
  scopes: readonly string[];
  lastUsedAt: string | null;
  createdAt: string;
  deviceName?: string | null;
  agentKinds?: readonly string[] | null;
};

export function TokensPanel({ initialTokens }: { initialTokens: Token[] }) {
  const [tokens, setTokens] = useState(initialTokens);
  const [message, setMessage] = useState("");

  useEffect(() => { setTokens(initialTokens); }, [initialTokens]);

  async function revoke(id: string) {
    if (!window.confirm("Disconnect this device?")) return;
    const response = await fetch(`/api/tokens/${id}`, { method: "DELETE" });
    if (response.ok) setTokens((current) => current.filter((token) => token.id !== id));
    else setMessage("Could not disconnect this device.");
  }

  return (
    <div className="tokens-panel">
      <p className="field-help">Connect a new device from a terminal with <code>npx @coachline/cli connect</code>. Tokens stay hidden and can be revoked here.</p>
      <div className="token-list">
        {tokens.map((token) => (
          <div className="token-row" key={token.id}>
            <div>
              <strong>{token.deviceName ?? token.name}</strong>
              <code>{token.tokenHint}</code>
              <small>{token.agentKinds?.join(", ") ?? "Connected device"} · {token.lastUsedAt ? `Last used ${new Date(token.lastUsedAt).toLocaleString()}` : "Not used yet"}</small>
            </div>
            <button className="button button-danger" type="button" onClick={() => void revoke(token.id)}>Disconnect</button>
          </div>
        ))}
        {tokens.length === 0 ? <p className="empty-state">No connected devices.</p> : null}
      </div>
      <p className="save-status" aria-live="polite">{message}</p>
    </div>
  );
}
