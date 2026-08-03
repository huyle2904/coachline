"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ItemActions({ itemId }: { itemId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function act(action: "delete" | "not_useful") {
    if (action === "not_useful" && !window.confirm("Hide this item and block the same exact match in the future?")) return;
    if (action === "delete" && !window.confirm("Delete this Learning Item permanently?")) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/library/${itemId}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
      if (!response.ok) throw new Error("Request failed");
      router.push("/library");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="item-actions">
      <button disabled={busy} className="button button-quiet" onClick={() => act("not_useful")}>Not useful</button>
      <button disabled={busy} className="button button-danger" onClick={() => act("delete")}>Delete</button>
    </div>
  );
}
