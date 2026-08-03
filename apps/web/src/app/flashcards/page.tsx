import Link from "next/link";
import { FlashcardDeck } from "../../components/FlashcardDeck";
import { AppNav } from "../../components/AppNav";
import { getLearnerSession } from "../../lib/auth";
import { listLearningItems } from "../../lib/store";

export default async function FlashcardsPage() {
  const session = await getLearnerSession();
  if (!session) return <main className="center-shell"><h1>Sign in required</h1><Link href="/login">Go to sign in</Link></main>;
  const items = await listLearningItems(session.learnerId);
  return <main className="app-shell"><AppNav active="/flashcards" /><header className="page-header compact"><div><p className="eyebrow">Quick review</p><h1>Flashcards</h1><p>Tap a card to reveal the useful detail. No review score is recorded.</p></div><Link className="button button-quiet" href="/library">Back to library</Link></header><FlashcardDeck items={items} /></main>;
}
