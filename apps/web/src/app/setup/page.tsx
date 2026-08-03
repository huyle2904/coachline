import Link from "next/link";
import { AppNav } from "../../components/AppNav";

export default function SetupPage() {
  return <main className="app-shell"><AppNav active="/setup" /><header className="page-header compact"><div><p className="eyebrow">Connect your workflow</p><h1>Setup</h1><p>Use the hosted integration endpoint with a revocable Agent Token.</p></div></header><section className="setup-card"><h2>1. Create a token</h2><p>Go to <Link href="/settings/tokens">Agent Tokens</Link> and create a named token. The full token is shown only once.</p><h2>2. Configure the context endpoint</h2><pre>{`GET ${process.env.APP_BASE_URL ?? "http://localhost:3000"}/api/integration/context\nAuthorization: Bearer cln_...`}</pre><h2>3. Configure the MCP endpoint</h2><pre>{`POST ${process.env.APP_BASE_URL ?? "http://localhost:3000"}/api/mcp\nAuthorization: Bearer cln_...`}</pre><p className="field-help">The adapter should fetch context once per session, show at most one Coaching Line, and record exactly the visible Learning Focus.</p></section></main>;
}
