import Link from "next/link";

export function AppNav({ active }: { active?: string }) {
  const links = [
    ["/library", "Library"],
    ["/flashcards", "Flashcards"],
    ["/settings", "Settings"],
    ["/setup", "Setup"],
  ] as const;
  return (
    <nav className="app-nav" aria-label="Application navigation">
      <Link className="brand" href="/">
        <span className="brand-mark">C</span>
        <span>Coachline</span>
      </Link>
      <div className="app-nav-links">
        {links.map(([href, label]) => <Link className={active === href ? "active" : ""} href={href} key={href}>{label}</Link>)}
      </div>
      <a className="signout-link" href="/auth/signout">Sign out</a>
    </nav>
  );
}
