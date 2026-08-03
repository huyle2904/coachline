# Coding English Coach

This context describes language learning that happens inside a learner's
normal work with a coding agent.

## Language

**Learner**:
The person whose English usage, learning history, and review progress belong
to the product.
_Avoid_: User, account

**Learner Account**:
The authenticated identity that owns one Learner's preferences, Learning
Events, and access from connected Coding Agents.
_Avoid_: User record, profile

**Agent Token**:
A revocable secret that connects one Coding Agent installation to a Learner
Account.
_Avoid_: Password, shared API key

**Coding Agent**:
The software environment in which a Learner submits coding requests and the
requested work is carried out, such as Codex, Claude Code, or OpenCode.
_Avoid_: Model, provider, host

**Eligible Prompt**:
A Learner-authored coding request that may produce a Learning Focus under the
active Coaching Mode and Coaching Depth.
_Avoid_: Every message, agent output

**Model**:
The underlying AI model used by a Coding Agent to reason and generate
responses.
_Avoid_: Coding Agent, provider

**Coaching Turn**:
One learner-authored coding request together with the immediate language
feedback it produces.
_Avoid_: Chat, interaction

**Mixed-Language Prompt**:
A coding request that combines English with Vietnamese wording. Vietnamese
phrases are treated as opportunities to suggest usable English vocabulary or
Technical Terms.
_Avoid_: Invalid prompt, untranslated prompt

**Vietnamese Prompt**:
A coding request written entirely in Vietnamese that may produce one useful
English vocabulary or Technical Term suggestion, but not a full translation.
_Avoid_: Uncoached prompt, translation request

**Coaching Line**:
The brief, user-visible English correction or suggestion shown immediately
before the Coding Agent begins the requested work. It contains no explanation
or lesson.
_Avoid_: Correction message, English note

**Coaching Mode**:
The Learner's account-level choice between no coaching or collection (`off`),
feedback only when useful (`on`), and visible feedback on every Coaching Turn
(`always`). A conversation may temporarily override the account default.
_Avoid_: Coachline config, display mode

**Coaching Depth**:
The Learner's choice of vocabulary-focused feedback (`vocabulary`), selective
vocabulary and grammar feedback (`balanced`), or complete sentence correction
(`full`). `balanced` is the default.
_Avoid_: Correction level, detail mode

**Language Issue**:
One discrete problem in learner-authored English, including spelling, grammar,
word choice, sentence structure, or naturalness.
_Avoid_: Grammar error

**Learning Focus**:
The single highest-value correction or suggestion selected for the Coaching
Line in a Coaching Turn.
_Avoid_: Primary issue, highlighted error

**Learning Event**:
A lasting record of the Learning Focus shown during one Coaching Turn. A turn
does not create hidden Learning Events for feedback the Learner never saw.
_Avoid_: Log, history entry

**Learning Item**:
A normalized entry in the Learning Library that combines exactly matching
Learning Events and records how often the Learner encountered it.
_Avoid_: Learning Event, semantic cluster

**Suppressed Learning Item**:
A Learning Item marked `Not useful`, hidden from the Learning Library and
excluded from exact-match suggestions in future Coaching Turns.
_Avoid_: Deleted item, archived item

**Learning Excerpt**:
The smallest Learner-authored passage needed to understand the evidence in a
Learning Event. It may be English or a short Vietnamese phrase that prompted
an English vocabulary or Technical Term suggestion.
_Avoid_: Full prompt, raw prompt

**Technical Term**:
An established English word or phrase used by software practitioners to name
a Technical Concept.
_Avoid_: Jargon, keyword

**Technical Concept**:
The software-development idea named by a Technical Term and explained with
meaning, use, and relevant distinctions.
_Avoid_: Vocabulary

**Learning Library**:
The Learner's browsable collection of Learning Items covering vocabulary,
Language Issues, corrected English, and Technical Concepts captured from work.
_Avoid_: Dashboard, review queue

**Flashcard**:
A simple front-and-back study view created from an item in the Learning
Library.
_Avoid_: Review Item, quiz question

**Learning Explanation**:
A concise Vietnamese explanation of a Learning Event, supported by English
terms, corrections, and usage examples.
_Avoid_: Lesson, English definition
