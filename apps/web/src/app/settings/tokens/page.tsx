import Link from "next/link";
import { AppNav } from "../../../components/AppNav";
import { TokensPanel } from "../../../components/TokensPanel";
import { getLearnerSession } from "../../../lib/auth";
import { listAgentTokens } from "../../../lib/store";

export default async function TokensPage() {
  const session = await getLearnerSession();
  if (!session) return <main className="center-shell"><h1>Sign in required</h1><Link href="/login">Go to sign in</Link></main>;
  const tokens = await listAgentTokens(session.learnerId);
  return <main className="app-shell"><AppNav active="/settings" /><Link className="back-link" href="/settings">← Settings</Link><header className="page-header compact"><div><p className="eyebrow">Coding Agent access</p><h1>Agent Tokens</h1><p>Create one token for each installation or device and revoke them independently.</p></div></header><section className="settings-card"><TokensPanel initialTokens={tokens} /></section></main>;
}
