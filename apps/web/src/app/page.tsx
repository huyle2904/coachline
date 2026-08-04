const features = [
  {
    icon: "🔤",
    title: "Learn from real work",
    description: "Keep one useful correction from the prompts you already write.",
  },
  {
    icon: "💡",
    title: "Build technical vocabulary",
    description: "Turn the words behind your coding ideas into reusable English.",
  },
  {
    icon: "✍️",
    title: "Keep coding first",
    description: "See one short coaching line, then continue the task without interruption.",
  },
];

export default function HomePage() {
  return (
    <main className="shell">
      <nav className="nav" aria-label="Main navigation">
        <a className="brand" href="/" aria-label="Coachline home">
          <span className="brand-mark">C</span>
          <span>Coachline</span>
        </a>
        <a className="nav-link" href="/login">
          Sign in
        </a>
      </nav>

      <section className="hero" aria-labelledby="hero-title">
        <p className="eyebrow">English for the work you already do</p>
        <h1 id="hero-title">
          Make every coding prompt a little more <span>natural.</span>
        </h1>
        <p className="hero-copy">
          Coachline gives you one useful English correction before your Coding
          Agent starts the task, then saves the learning focus for later review.
        </p>
        <div className="hero-actions">
          <a className="button button-primary" href="/login">
            Open your library
            <span aria-hidden="true">→</span>
          </a>
          <a className="button button-quiet" href="#how-it-works">
            See how it works
          </a>
        </div>
        <p className="hero-note">Your data stays private to your account. Built for everyday software work.</p>
      </section>

      <section id="how-it-works" className="feature-grid" aria-label="How Coachline works">
        {features.map((feature) => (
          <article className="feature-card" key={feature.title}>
            <span className="feature-icon" aria-hidden="true">
              {feature.icon}
            </span>
            <h2>{feature.title}</h2>
            <p>{feature.description}</p>
          </article>
        ))}
      </section>

      <footer className="footer">
        <span>Coachline</span>
        <span>Practical English coaching for Coding Agents.</span>
      </footer>
    </main>
  );
}
