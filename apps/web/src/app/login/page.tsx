import Link from "next/link";
import { isSupabaseConfigured } from "../../lib/supabase";

const errors: Record<string, string> = {
  missing_code: "The GitHub callback did not include a code.",
  oauth_start_failed: "GitHub sign-in could not be started.",
  oauth_exchange_failed: "GitHub sign-in could not be completed.",
  not_allowlisted: "This GitHub account is not allowlisted for Coachline.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  const message = params.error ? errors[params.error] ?? "Sign-in failed." : null;
  const configured = isSupabaseConfigured();
  return (
    <main className="auth-shell">
      <Link className="back-link" href="/">← Coachline</Link>
      <section className="auth-card" aria-labelledby="login-title">
        <p className="eyebrow">Private learning library</p>
        <h1 id="login-title">Keep the useful bits.</h1>
        <p className="auth-copy">Sign in to review the English you use while building software.</p>
        {message ? <p className="error-message" role="alert">{message}</p> : null}
        {configured ? (
          <a className="button button-primary button-wide" href="/auth/login">Continue with GitHub <span aria-hidden="true">→</span></a>
        ) : (
          <Link className="button button-primary button-wide" href="/library">Open local demo <span aria-hidden="true">→</span></Link>
        )}
        <p className="auth-note">{configured ? "Only the configured owner account can enter this MVP." : "Supabase is not configured, so the local demo mode is active."}</p>
      </section>
    </main>
  );
}
