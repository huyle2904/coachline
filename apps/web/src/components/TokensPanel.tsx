"use client";

import { useEffect, useState } from "react";

type Token = { id: string; name: string; tokenHint: string; scopes: readonly string[]; lastUsedAt: string | null; createdAt: string };

export function TokensPanel({ initialTokens }: { initialTokens: Token[] }) {
  const [tokens, setTokens] = useState(initialTokens);
  const [name, setName] = useState("");
  const [newToken, setNewToken] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => { setTokens(initialTokens); }, [initialTokens]);
  async function createToken() {
    const response = await fetch("/api/tokens", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
    if (!response.ok) { setMessage("Could not create token."); return; }
    const created = await response.json() as { token: string; record: Token };
    setTokens((current) => [created.record, ...current]);
    setNewToken(created.token);
    setName("");
    setMessage("Copy this token now. It will not be shown again.");
  }
  async function revoke(id: string) {
    if (!window.confirm("Revoke this Agent Token?")) return;
    const response = await fetch(`/api/tokens/${id}`, { method: "DELETE" });
    if (response.ok) setTokens((current) => current.filter((token) => token.id !== id));
  }
  return (
    <div className="tokens-panel">
      <form className="token-create" onSubmit={(event) => { event.preventDefault(); void createToken(); }}>
        <label><span>Token name</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="My laptop" maxLength={100} /></label>
        <button className="button button-primary" type="submit" disabled={!name.trim()}>Create token</button>
      </form>
      {newToken ? <div className="token-once"><strong>Copy this token now</strong><code>{newToken}</code><p>{message}</p></div> : null}
      {!newToken ? <p className="field-help">Each installation gets one independently revocable token. Store it in your Coding Agent configuration.</p> : null}
      <div className="token-list">
        {tokens.map((token) => <div className="token-row" key={token.id}><div><strong>{token.name}</strong><code>{token.tokenHint}</code><small>{token.scopes.join(" · ")}</small></div><button className="button button-danger" onClick={() => void revoke(token.id)}>Revoke</button></div>)}
        {tokens.length === 0 ? <p className="empty-state">No active Agent Tokens.</p> : null}
      </div>
    </div>
  );
}
