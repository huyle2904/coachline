"use client";

import { useState } from "react";

export function AccountDangerZone() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function deleteAccount() {
    if (!window.confirm("Delete your Coachline account and all learning data? This cannot be undone.")) return;
    setBusy(true);
    const response = await fetch("/api/account", { method: "DELETE" });
    if (!response.ok) {
      setBusy(false);
      setMessage("Could not delete the account.");
      return;
    }
    window.location.href = "/login?deleted=1";
  }

  return (
    <section className="settings-card danger-card" aria-labelledby="danger-title">
      <p className="eyebrow">Account control</p>
      <h2 id="danger-title">Delete account</h2>
      <p className="field-help">This revokes connected devices and permanently removes your Coachline learning data.</p>
      <button className="button button-danger" type="button" disabled={busy} onClick={() => void deleteAccount()}>Delete my account</button>
      <p className="save-status" aria-live="polite">{message}</p>
    </section>
  );
}
