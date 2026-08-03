import Link from "next/link";
import type { LearningCategory } from "@coachline/contracts";
import { AppNav } from "../../components/AppNav";
import { getLearnerSession } from "../../lib/auth";
import { listLearningItems } from "../../lib/store";

const filters: Array<[string, string]> = [["", "All"], ["vocabulary", "Vocabulary"], ["grammar", "Grammar"], ["technical_concept", "Technical Concepts"]];
const icons: Record<LearningCategory, string> = { vocabulary: "🔤", grammar: "✍️", technical_concept: "💡" };

function formatDate(value: string) { return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value)); }

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const session = await getLearnerSession();
  if (!session) return <main className="center-shell"><h1>Sign in required</h1><Link href="/login">Go to sign in</Link></main>;
  const params = await searchParams;
  const selected = filters.some(([value]) => value === (params.category ?? "")) ? (params.category ?? "") : "";
  const items = await listLearningItems(session.learnerId, selected ? selected as LearningCategory : undefined);
  return (
    <main className="app-shell">
      <AppNav active="/library" />
      <header className="page-header"><div><p className="eyebrow">Your working English</p><h1>Recent Learning</h1><p>Small, useful language points captured from software work.</p></div><Link className="button button-primary" href="/flashcards">Review cards <span aria-hidden="true">→</span></Link></header>
      <div className="filter-row" aria-label="Learning category filters">{filters.map(([value, label]) => <Link className={selected === value ? "filter active" : "filter"} href={value ? `/library?category=${value}` : "/library"} key={value}>{label}</Link>)}</div>
      <section className="library-grid" aria-label="Learning Items">
        {items.map((item) => <Link className="learning-card" href={`/library/${item.id}`} key={item.id}><div className="card-top"><span className="category-icon">{icons[item.category]}</span><span className="category-label">{item.category === "technical_concept" ? "Technical Concept" : item.category}</span></div><h2>{item.answer}</h2><p className="excerpt">{item.sourceExcerpt}</p><p className="explanation">{item.explanationVi}</p><div className="card-meta"><span>{item.encounterCount} encounter{item.encounterCount === 1 ? "" : "s"}</span><span>{formatDate(item.lastSeenAt)}</span></div></Link>)}
        {items.length === 0 ? <div className="empty-card"><span className="feature-icon">🌱</span><h2>No learning items in this view.</h2><p>When a Coding Agent shows a useful Coaching Line, it will appear here.</p></div> : null}
      </section>
    </main>
  );
}
