import Link from "next/link";
import { AccountDangerZone } from "../../components/AccountDangerZone";
import { AppNav } from "../../components/AppNav";
import { SettingsForm } from "../../components/SettingsForm";
import { getLearnerSession } from "../../lib/auth";
import { getPreferences } from "../../lib/store";

export default async function SettingsPage() {
  const session = await getLearnerSession();
  if (!session) return <main className="center-shell"><h1>Sign in required</h1><Link href="/login">Go to sign in</Link></main>;
  const preferences = await getPreferences(session.learnerId);
  return (
    <main className="app-shell">
      <AppNav active="/settings" />
      <header className="page-header compact"><div><p className="eyebrow">Account defaults</p><h1>Settings</h1><p>These defaults apply when a new Coding Agent session starts.</p></div></header>
      <section className="settings-card"><SettingsForm initialMode={preferences.mode} initialDepth={preferences.depth} /><Link className="settings-link" href="/settings/tokens">Manage connected devices →</Link></section>
      <AccountDangerZone />
    </main>
  );
}
