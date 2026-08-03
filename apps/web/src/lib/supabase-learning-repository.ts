import type { AgentKind, CoachingDepth, LearningCategory, LearningItemView } from "@coachline/contracts";
import { LearningEventSuppressedError, type LearningRepository, type StoredLearningEvent, type StoredLearningItem } from "@coachline/learning-core";
import { createServiceSupabaseClient } from "./supabase";

type ItemRow = {
  id: string;
  learner_id: string;
  category: LearningCategory;
  focus_type: LearningItemView["focusType"] | null;
  normalized_key_hash: string;
  source_excerpt: string | null;
  displayed_line: string | null;
  answer: string | null;
  explanation_vi: string | null;
  example_en: string | null;
  technical_term: string | null;
  technical_meaning_vi: string | null;
  technical_when_to_use_vi: string | null;
  encounter_count: number;
  first_seen_at: string;
  last_seen_at: string;
  status: LearningItemView["status"];
};

type EventRow = {
  id: string;
  learner_id: string;
  learning_item_id: string;
  idempotency_key: string;
  created_at: string;
};

function mapItem(row: ItemRow): StoredLearningItem {
  return {
    id: row.id,
    learnerId: row.learner_id,
    normalizedKeyHash: row.normalized_key_hash,
    category: row.category,
    focusType: row.focus_type ?? (row.category === "technical_concept" ? "technical_term" : "word_choice"),
    sourceExcerpt: row.source_excerpt ?? "",
    displayedLine: row.displayed_line ?? "",
    answer: row.answer ?? "",
    explanationVi: row.explanation_vi ?? "",
    exampleEn: row.example_en ?? "",
    ...(row.technical_term && row.technical_meaning_vi && row.technical_when_to_use_vi
      ? { technicalConcept: { term: row.technical_term, meaningVi: row.technical_meaning_vi, whenToUseVi: row.technical_when_to_use_vi } }
      : {}),
    encounterCount: row.encounter_count,
    firstSeenAt: row.first_seen_at,
    lastSeenAt: row.last_seen_at,
    status: row.status,
  };
}

function mapEvent(row: EventRow): StoredLearningEvent {
  return { id: row.id, learnerId: row.learner_id, learningItemId: row.learning_item_id, idempotencyKey: row.idempotency_key, createdAt: row.created_at };
}

export class SupabaseLearningRepository implements LearningRepository {
  constructor(private readonly client: NonNullable<ReturnType<typeof createServiceSupabaseClient>>) {}

  async findEventByIdempotencyKey(learnerId: string, idempotencyKey: string): Promise<StoredLearningEvent | null> {
    const { data, error } = await this.client.from("learning_events").select("id, learner_id, learning_item_id, idempotency_key, created_at").eq("learner_id", learnerId).eq("idempotency_key", idempotencyKey).maybeSingle();
    if (error) throw new Error(`Could not read Learning Event: ${error.message}`);
    return data ? mapEvent(data as EventRow) : null;
  }

  async findItemByKey(learnerId: string, category: LearningCategory, normalizedKeyHash: string): Promise<StoredLearningItem | null> {
    const { data, error } = await this.client.from("learning_items").select("*").eq("learner_id", learnerId).eq("category", category).eq("normalized_key_hash", normalizedKeyHash).maybeSingle();
    if (error) throw new Error(`Could not read Learning Item: ${error.message}`);
    return data ? mapItem(data as ItemRow) : null;
  }

  async recordEvent(input: {
    learnerId: string;
    idempotencyKey: string;
    agentKind: AgentKind;
    coachingDepth: CoachingDepth;
    normalizedKeyHash: string;
    learning: Omit<LearningItemView, "id" | "encounterCount" | "firstSeenAt" | "lastSeenAt" | "status">;
  }): Promise<{ item: StoredLearningItem; event: StoredLearningEvent }> {
    const { data, error } = await this.client.rpc("record_learning_event", {
      p_learner_id: input.learnerId,
      p_idempotency_key: input.idempotencyKey,
      p_agent_kind: input.agentKind,
      p_coaching_depth: input.coachingDepth,
      p_category: input.learning.category,
      p_focus_type: input.learning.focusType,
      p_normalized_key_hash: input.normalizedKeyHash,
      p_source_excerpt: input.learning.sourceExcerpt,
      p_displayed_line: input.learning.displayedLine,
      p_answer: input.learning.answer,
      p_explanation_vi: input.learning.explanationVi,
      p_example_en: input.learning.exampleEn,
      p_technical_term: input.learning.technicalConcept?.term ?? null,
      p_technical_meaning_vi: input.learning.technicalConcept?.meaningVi ?? null,
      p_technical_when_to_use_vi: input.learning.technicalConcept?.whenToUseVi ?? null,
    });
    if (error) {
      throw new Error(`Could not record Learning Event: ${error.message}`);
    }
    if (data && !Array.isArray(data) && (data as { suppressed?: boolean }).suppressed === true) {
      throw new LearningEventSuppressedError();
    }
    if (!data || Array.isArray(data) || !(data as { item?: ItemRow; event?: EventRow }).item || !(data as { event?: EventRow }).event) {
      throw new Error("Could not record Learning Event: database function returned no item");
    }
    const result = data as { item: ItemRow; event: EventRow };
    return { item: mapItem(result.item), event: mapEvent(result.event) };
  }

  async listItems(learnerId: string, category?: LearningCategory): Promise<StoredLearningItem[]> {
    let query = this.client.from("learning_items").select("*").eq("learner_id", learnerId).eq("status", "active").order("last_seen_at", { ascending: false });
    if (category) query = query.eq("category", category);
    const { data, error } = await query;
    if (error) throw new Error(`Could not list Learning Items: ${error.message}`);
    return (data as ItemRow[]).map(mapItem);
  }

  async listSuppressedKeyHashes(learnerId: string): Promise<string[]> {
    const { data, error } = await this.client.from("learning_items").select("normalized_key_hash").eq("learner_id", learnerId).eq("status", "suppressed");
    if (error) throw new Error(`Could not list suppressions: ${error.message}`);
    return (data as Array<{ normalized_key_hash: string }>).map((row) => row.normalized_key_hash);
  }

  async deleteItem(learnerId: string, itemId: string): Promise<boolean> {
    const { data, error } = await this.client.from("learning_items").delete().eq("learner_id", learnerId).eq("id", itemId).select("id");
    if (error) throw new Error(`Could not delete Learning Item: ${error.message}`);
    return (data as Array<{ id: string }>).length > 0;
  }

  async suppressItem(learnerId: string, itemId: string): Promise<boolean> {
    const { data, error } = await this.client.rpc("suppress_learning_item", {
      p_learner_id: learnerId,
      p_item_id: itemId,
    });
    if (error) throw new Error(`Could not suppress Learning Item: ${error.message}`);
    return data === true;
  }
}
