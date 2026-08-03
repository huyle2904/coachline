import Link from "next/link";
import { notFound } from "next/navigation";
import { AppNav } from "../../../components/AppNav";
import { ItemActions } from "../../../components/ItemActions";
import { getLearnerSession } from "../../../lib/auth";
import { getLearningItem } from "../../../lib/store";

export default async function LearningItemPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getLearnerSession();
  if (!session) return <main className="center-shell"><h1>Sign in required</h1><Link href="/login">Go to sign in</Link></main>;
  const { id } = await params;
  const item = await getLearningItem(session.learnerId, id);
  if (!item) notFound();
  return (
    <main className="app-shell"><AppNav active="/library" /><Link className="back-link" href="/library">← Back to library</Link><article className="detail-card"><p className="eyebrow">{item.category === "technical_concept" ? "Technical Concept" : item.category}</p><h1>{item.answer}</h1><p className="detail-excerpt">{item.sourceExcerpt}</p><div className="detail-section"><span className="detail-label">Coaching Line</span><p className="coaching-line">{item.displayedLine}</p></div><div className="detail-columns"><div><span className="detail-label">Explanation</span><p>{item.explanationVi}</p></div><div><span className="detail-label">Example</span><p className="example-text">{item.exampleEn}</p></div></div>{item.technicalConcept ? <div className="concept-box"><span className="detail-label">When to use</span><p>{item.technicalConcept.whenToUseVi}</p><span className="detail-label">Meaning</span><p>{item.technicalConcept.meaningVi}</p></div> : null}<div className="detail-meta"><span>{item.encounterCount} encounter{item.encounterCount === 1 ? "" : "s"}</span><span>First seen {new Date(item.firstSeenAt).toLocaleDateString("en")}</span></div><ItemActions itemId={item.id} /></article></main>
  );
}
