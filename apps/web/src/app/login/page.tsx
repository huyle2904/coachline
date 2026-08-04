import Link from "next/link";
import { isSupabaseConfigured } from "../../lib/supabase";

const errors: Record<string, string> = {
  missing_code: "The GitHub callback did not include a code.",
  oauth_start_failed: "GitHub sign-in could not be started.",
  oauth_exchange_failed: "GitHub sign-in could not be completed.",
  invalid_provider: "Please sign in with a GitHub account.",
  account_setup_failed: "Coachline could not finish setting up your account.",
  signup_disabled: "New account signup is temporarily disabled.",
  deleted: "Your account and learning data were deleted.",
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
        <p className="auth-note">{configured ? "Sign in with GitHub to keep your learning data connected across devices." : "Supabase is not configured, so the local demo mode is active."}</p>
      </section>
    </main>
  );
}
