"use client";

import { useState } from "react";

type Props = {
  userCode: string;
  deviceName: string;
  agentKinds: string[];
  scope: string;
  status: string;
};

export function PairingApproval({ userCode, deviceName, agentKinds, scope, status: initialStatus }: Props) {
  const [status, setStatus] = useState(initialStatus);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function decide(action: "approve" | "deny") {
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/pairings/approve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userCode, action }),
    });
    const body = await response.json().catch(() => null) as { status?: string; message?: string } | null;
    setBusy(false);
    if (!response.ok) {
      setMessage(body?.message ?? "This pairing could not be completed.");
      return;
    }
    setStatus(body?.status ?? (action === "approve" ? "approved" : "denied"));
    setMessage(action === "approve" ? "Device approved. Return to your terminal to finish setup." : "Device denied.");
  }

  if (status === "consumed") return <p className="success-message">This device connection has already been completed.</p>;
  if (status === "denied") return <p className="error-message">This device connection is no longer available.</p>;
  if (status === "expired") return <p className="error-message">This device connection has expired. Start `coachline connect` again.</p>;

  return (
    <section className="settings-card pairing-card" aria-labelledby="pairing-title">
      <p className="eyebrow">Connect your coding agent</p>
      <h1 id="pairing-title">Approve this device</h1>
      <p className="auth-copy">Check that the device name and code match the terminal you opened.</p>
      <dl className="pairing-details">
        <div><dt>Device</dt><dd>{deviceName}</dd></div>
        <div><dt>Agents</dt><dd>{agentKinds.join(", ")}</dd></div>
        <div><dt>Scope</dt><dd>{scope}</dd></div>
        <div><dt>Code</dt><dd><code>{userCode}</code></dd></div>
      </dl>
      <div className="form-footer pairing-actions">
        <button className="button button-primary" type="button" disabled={busy || status === "approved"} onClick={() => void decide("approve")}>Approve device</button>
        <button className="button button-danger" type="button" disabled={busy || status === "approved"} onClick={() => void decide("deny")}>Deny</button>
      </div>
      <p className={message.startsWith("Device approved") ? "success-message" : "save-status"} aria-live="polite">{message}</p>
    </section>
  );
}
