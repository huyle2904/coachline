"use client";

import { useState } from "react";
import type { CoachingDepth, CoachingMode } from "@coachline/contracts";

export function SettingsForm({ initialMode, initialDepth }: { initialMode: CoachingMode; initialDepth: CoachingDepth }) {
  const [mode, setMode] = useState<CoachingMode>(initialMode);
  const [depth, setDepth] = useState<CoachingDepth>(initialDepth);
  const [status, setStatus] = useState("");
  async function save() {
    setStatus("Saving...");
    const response = await fetch("/api/settings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode, depth }) });
    setStatus(response.ok ? "Saved" : "Could not save settings");
  }
  return (
    <form className="settings-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
      <label>
        <span>Coaching mode</span>
        <select value={mode} onChange={(event) => setMode(event.target.value as CoachingMode)}>
          <option value="off">Off</option>
          <option value="on">On, only when useful</option>
          <option value="always">Always show a line</option>
        </select>
      </label>
      <p className="field-help">`on` shows and records feedback only when the prompt has learning value.</p>
      <label>
        <span>Coaching depth</span>
        <select value={depth} onChange={(event) => setDepth(event.target.value as CoachingDepth)}>
          <option value="vocabulary">Vocabulary and technical terms</option>
          <option value="balanced">Balanced vocabulary and grammar</option>
          <option value="full">Full sentence correction</option>
        </select>
      </label>
      <p className="field-help">Vocabulary is always prioritized over cosmetic grammar changes.</p>
      <div className="form-footer"><button className="button button-primary" type="submit">Save defaults</button><span className="save-status" aria-live="polite">{status}</span></div>
    </form>
  );
}
