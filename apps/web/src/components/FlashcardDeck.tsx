"use client";

import { useMemo, useState } from "react";
import type { LearningItemView } from "@coachline/contracts";

export function FlashcardDeck({ items }: { items: LearningItemView[] }) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [order, setOrder] = useState(items);
  const item = order[index];
  const progress = useMemo(() => order.length === 0 ? "0 / 0" : `${index + 1} / ${order.length}`, [index, order.length]);
  if (!item) return <div className="empty-card"><span className="feature-icon">🗂️</span><h2>Your cards will appear here.</h2><p>Record a useful Coaching Line first, then come back for a quick review.</p></div>;
  function next() { setIndex((current) => (current + 1) % order.length); setRevealed(false); }
  function previous() { setIndex((current) => (current - 1 + order.length) % order.length); setRevealed(false); }
  function shuffle() { setOrder([...order].sort(() => Math.random() - 0.5)); setIndex(0); setRevealed(false); }
  const isTechnicalConcept = item.category === "technical_concept";
  const front = isTechnicalConcept ? item.technicalConcept?.term ?? item.answer : item.sourceExcerpt;
  return (
    <div className="deck">
      <div className="deck-progress">{progress}</div>
      <button className={`flashcard ${revealed ? "revealed" : ""}`} onClick={() => setRevealed((value) => !value)} aria-label={revealed ? "Hide flashcard answer" : "Reveal flashcard answer"}>
        <span className="flashcard-label">{revealed ? "Answer" : item.category === "technical_concept" ? "Technical Term" : "Learning Excerpt"}</span>
        <strong>{revealed ? item.answer : front}</strong>
        {revealed ? <span className="flashcard-detail">{isTechnicalConcept && item.technicalConcept ? <>{item.technicalConcept.meaningVi}<br />{item.technicalConcept.whenToUseVi}<br /></> : item.explanationVi}<em>{item.exampleEn}</em></span> : <span className="flashcard-hint">Tap to reveal</span>}
      </button>
      <div className="deck-controls"><button className="button button-quiet" onClick={previous}>Previous</button><button className="button button-quiet" onClick={shuffle}>Shuffle</button><button className="button button-primary" onClick={next}>Next</button></div>
    </div>
  );
}
