import Link from "next/link";
import { AppNav } from "../../components/AppNav";

export default function SetupPage() {
  return (
    <main className="app-shell">
      <AppNav active="/setup" />
      <header className="page-header compact"><div><p className="eyebrow">Connect your workflow</p><h1>Connect an agent</h1><p>One browser approval connects your coding agent to your private learning library.</p></div></header>
      <section className="setup-card">
        <h2>Run one command</h2>
        <pre>npx @coachline/cli connect</pre>
        <p>The CLI detects supported agents, opens GitHub sign-in, and stores a revocable connection for this device.</p>
        <h2>After approval</h2>
        <p>Restart your Coding Agent and send a normal English software prompt. When Coachline shows a learning focus, it saves only that focus to your account.</p>
        <h2>Review your data</h2>
        <p>Open <Link href="/library">Library</Link> or <Link href="/flashcards">Flashcards</Link> to review your vocabulary, grammar and technical concepts.</p>
        <p className="field-help">For advanced self-hosting, the legacy setup command with an explicit token remains available.</p>
      </section>
    </main>
  );
}
