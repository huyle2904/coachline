import { z } from "zod";

const MAX_SHORT_TEXT = 500;
const MAX_EXPLANATION_TEXT = 1_000;

const unicodeText = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .refine((value) => Array.from(value).length <= max, {
      message: `must contain at most ${max} Unicode characters`,
    });

export const agentKindSchema = z.enum(["codex", "claude_code", "opencode"]);
export type AgentKind = z.infer<typeof agentKindSchema>;

export const coachingModeSchema = z.enum(["off", "on", "always"]);
export type CoachingMode = z.infer<typeof coachingModeSchema>;

export const coachingDepthSchema = z.enum(["vocabulary", "balanced", "full"]);
export type CoachingDepth = z.infer<typeof coachingDepthSchema>;

export const learningCategorySchema = z.enum([
  "vocabulary",
  "grammar",
  "technical_concept",
]);
export type LearningCategory = z.infer<typeof learningCategorySchema>;

export const learningFocusTypeSchema = z.enum([
  "spelling",
  "word_choice",
  "new_phrase",
  "grammar",
  "sentence_rewrite",
  "technical_term",
]);
export type LearningFocusType = z.infer<typeof learningFocusTypeSchema>;

export const focusIcon: Record<LearningFocusType, string> = {
  spelling: "🔤",
  word_choice: "🔤",
  new_phrase: "💡",
  grammar: "✍️",
  sentence_rewrite: "✍️",
  technical_term: "💡",
};

const technicalConceptSchema = z.object({
  term: unicodeText(MAX_SHORT_TEXT),
  meaningVi: unicodeText(MAX_EXPLANATION_TEXT),
  whenToUseVi: unicodeText(MAX_EXPLANATION_TEXT),
});

export const learningEventInputShape = {
  schemaVersion: z.literal(1),
  idempotencyKey: z.string().trim().min(1).max(200),
  agentKind: agentKindSchema,
  coachingDepth: coachingDepthSchema,
  category: learningCategorySchema,
  focusType: learningFocusTypeSchema,
  sourceExcerpt: unicodeText(MAX_SHORT_TEXT),
  displayedLine: unicodeText(MAX_SHORT_TEXT),
  answer: unicodeText(MAX_SHORT_TEXT),
  explanationVi: unicodeText(MAX_EXPLANATION_TEXT),
  exampleEn: unicodeText(MAX_SHORT_TEXT),
  technicalConcept: technicalConceptSchema.optional(),
} as const;

const learningEventBaseSchema = z.object(learningEventInputShape);

export const learningEventInputSchema = learningEventBaseSchema.superRefine(
  (value, context) => {
    const expectedIcon = focusIcon[value.focusType];
    if (!value.displayedLine.startsWith(expectedIcon)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["displayedLine"],
        message: `must start with the ${expectedIcon} icon for ${value.focusType}`,
      });
    }
    const remainingLine = value.displayedLine.slice(expectedIcon.length).trimStart();
    if (Object.values(focusIcon).some((icon) => remainingLine.startsWith(icon))) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["displayedLine"],
        message: "must contain exactly one leading coaching icon",
      });
    }

    if (value.category === "technical_concept") {
      if (value.focusType !== "technical_term") {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["focusType"],
          message: "technical_concept events must use the technical_term focus type",
        });
      }
      if (value.technicalConcept === undefined) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["technicalConcept"],
          message: "technicalConcept is required for technical_concept events",
        });
      }
    } else if (value.technicalConcept !== undefined) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["technicalConcept"],
        message: "technicalConcept is only allowed for technical_concept events",
      });
    }
  },
);
export type LearningEventInput = z.infer<typeof learningEventInputSchema>;

export const learningEventReceiptSchema = z.object({
  accepted: z.boolean(),
  itemId: z.string().uuid().optional(),
  duplicate: z.boolean().optional(),
  suppressed: z.boolean().optional(),
});
export type LearningEventReceipt = z.infer<typeof learningEventReceiptSchema>;

export const sessionContextSchema = z.object({
  schemaVersion: z.literal(1),
  policyVersion: z.string().trim().min(1),
  mode: coachingModeSchema,
  depth: coachingDepthSchema,
  suppressedKeyHashes: z.array(z.string().regex(/^[a-f0-9]{64}$/i)),
});
export type SessionContext = z.infer<typeof sessionContextSchema>;

export const learningItemStatusSchema = z.enum(["active", "suppressed"]);
export type LearningItemStatus = z.infer<typeof learningItemStatusSchema>;

export const learningItemViewSchema = z.object({
  id: z.string().uuid(),
  category: learningCategorySchema,
  focusType: learningFocusTypeSchema,
  sourceExcerpt: unicodeText(MAX_SHORT_TEXT),
  displayedLine: unicodeText(MAX_SHORT_TEXT),
  answer: unicodeText(MAX_SHORT_TEXT),
  explanationVi: unicodeText(MAX_EXPLANATION_TEXT),
  exampleEn: unicodeText(MAX_SHORT_TEXT),
  technicalConcept: technicalConceptSchema.optional(),
  encounterCount: z.number().int().positive(),
  firstSeenAt: z.string().datetime({ offset: true }),
  lastSeenAt: z.string().datetime({ offset: true }),
  status: learningItemStatusSchema,
});
export type LearningItemView = z.infer<typeof learningItemViewSchema>;

export const agentPrincipalSchema = z.object({
  learnerId: z.string().uuid(),
  tokenId: z.string().uuid(),
  scopes: z.array(z.enum(["context:read", "learning:write"])),
});
export type AgentPrincipal = z.infer<typeof agentPrincipalSchema>;

export const CONTRACT_SCHEMA_VERSION = 1 as const;
export const POLICY_VERSION = "1.0.0" as const;
