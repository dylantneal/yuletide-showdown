// Everything we say to the model lives here, so it's easy to tweak the tone.

export type Theme = 'christmas' | 'mostly-christmas' | 'custom';
export type Audience = 'kids' | 'family' | 'adults' | 'experts';

export interface GenOptions {
  theme: Theme;
  customTheme: string;
  audience: Audience;
  rounds: 1 | 2;
  categoryIdeas: string;
  avoid: string;
  notes: string;
}

export const DEFAULT_GEN_OPTIONS: GenOptions = {
  theme: 'christmas',
  customTheme: '',
  audience: 'family',
  rounds: 2,
  categoryIdeas: '',
  avoid: '',
  notes: '',
};

export const AUDIENCE_LABELS: Record<Audience, string> = {
  kids: 'Kids (around 8–12) with grown-ups',
  family: 'Mixed-age family',
  adults: 'Adults',
  experts: 'Trivia buffs',
};

const AUDIENCE_TEXT: Record<Audience, string> = {
  kids:
    'Mostly children around 8–12, playing with grown-ups. Low-value clues should be gettable by a bright 8-year-old; top values can stretch to what a well-read 12-year-old knows. Nothing scary or mature.',
  family:
    'A mixed-age family: kids around 10+, teens, parents and grandparents. Low values should be gettable by most of the family; high values should challenge the adults. Family-friendly.',
  adults: 'Adults who enjoy trivia. Low values easy, high values genuinely challenging but fair. Family-friendly.',
  experts: 'Serious trivia fans. Make it hard, like a TV quiz show, but still fair and verifiable. Family-friendly.',
};

export function audienceText(audience: string | undefined): string {
  return AUDIENCE_TEXT[(audience as Audience) ?? 'family'] ?? AUDIENCE_TEXT.family;
}

function themeText(o: GenOptions): string {
  switch (o.theme) {
    case 'christmas':
      return 'Every category is about Christmas and the holiday season: movies, songs, traditions around the world, history, food, stories, characters, winter and so on.';
    case 'mostly-christmas':
      return 'About two-thirds of the categories are about Christmas and the holidays; the rest are general-knowledge categories (with a light festive twist where it fits naturally).';
    case 'custom':
      return o.customTheme.trim() || 'Christmas and the holiday season.';
  }
}

function extras(o: GenOptions): string {
  return [
    o.avoid.trim() && `Avoid these topics entirely: ${o.avoid.trim()}`,
    o.notes.trim() && `Notes from the host: ${o.notes.trim()}`,
  ]
    .filter(Boolean)
    .join('\n');
}

// ---------------------------------------------------------------------------
// JSON schemas (OpenAI Structured Outputs, strict mode)
// ---------------------------------------------------------------------------

const clueSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['clue', 'response', 'alternates', 'funFact'],
  properties: {
    clue: { type: 'string' },
    response: { type: 'string' },
    alternates: { type: 'array', items: { type: 'string' } },
    funFact: { type: 'string' },
  },
};

const categoryPlanSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'description'],
  properties: { title: { type: 'string' }, description: { type: 'string' } },
};

export function planSchema(rounds: number) {
  const roundKeys = Array.from({ length: rounds }, (_, i) => `round${i + 1}`);
  return {
    type: 'object',
    additionalProperties: false,
    required: [...roundKeys, 'final', 'tiebreaker'],
    properties: {
      ...Object.fromEntries(roundKeys.map((k) => [k, { type: 'array', items: categoryPlanSchema }])),
      final: categoryPlanSchema,
      tiebreaker: categoryPlanSchema,
    },
  };
}

export const singleCategoryPlanSchema = categoryPlanSchema;

export const categoryCluesSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['clues', 'spare'],
  properties: { clues: { type: 'array', items: clueSchema }, spare: clueSchema },
};

export const singleClueSchema = clueSchema;

export const checkSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['results'],
  properties: {
    results: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['index', 'ok', 'problem'],
        properties: { index: { type: 'integer' }, ok: { type: 'boolean' }, problem: { type: 'string' } },
      },
    },
  },
};

export const fixSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['clues'],
  properties: {
    clues: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['index', 'clue', 'response', 'alternates', 'funFact'],
        properties: { index: { type: 'integer' }, ...clueSchema.properties },
      },
    },
  },
};

export const judgeSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['reasoning', 'correct'],
  properties: { reasoning: { type: 'string' }, correct: { type: 'boolean' } },
};

// ---------------------------------------------------------------------------
// Prompts
// ---------------------------------------------------------------------------

export interface Prompt {
  system: string;
  user: string;
}

export function planPrompt(o: GenOptions): Prompt {
  const total = o.rounds * 6 + 2;
  return {
    system:
      'You are the head writer for a family Christmas quiz-show night in the classic format: each round has 6 categories of 5 clues, and the game ends with a single Final clue. You design the categories.',
    user: [
      'Design the categories for this game.',
      '',
      `Theme: ${themeText(o)}`,
      `Players: ${audienceText(o.audience)}`,
      o.categoryIdeas.trim() &&
        `The host suggested these category ideas. Use or adapt them where they fit: ${o.categoryIdeas.trim()}`,
      extras(o),
      '',
      o.rounds === 2
        ? 'There are 2 rounds of exactly 6 categories each (round1 and round2). Round 2 should lean a little harder.'
        : 'There is 1 round of exactly 6 categories (round1).',
      'Also give one Final category (suited to a single, satisfying, harder clue) and one tiebreaker category.',
      '',
      'For each category:',
      '- title: short and fun, at most 4 words and 28 characters. Wordplay is welcome but the topic must be clear.',
      '- description: one sentence telling the clue writer exactly what the category covers.',
      '',
      `All ${total} categories must be different from each other, cover a good variety of topics, and each must have plenty of well-documented facts to write clues about.`,
    ].join('\n'),
  };
}

export function rerollPrompt(o: GenOptions, slot: string, existing: string[]): Prompt {
  return {
    system: planPrompt(o).system,
    user: [
      `Suggest one new category for ${slot}.`,
      `Theme: ${themeText(o)}`,
      `Players: ${audienceText(o.audience)}`,
      extras(o),
      `It must be clearly different from all of these existing categories: ${existing.map((t) => `"${t}"`).join(', ')}.`,
      'title: short and fun, at most 4 words and 28 characters. description: one sentence saying exactly what it covers.',
    ]
      .filter(Boolean)
      .join('\n'),
  };
}

const CLUE_RULES = `You write clues for a family Christmas quiz-show night played in the classic answer-and-question format: the host reads a clue phrased as a statement, and players reply with the response it describes.
Example: clue "This reindeer's glowing nose guided Santa's sleigh one foggy night" → response "Rudolph".

Rules for every clue:
- Exactly one correct response. If more than one answer could fit, add detail until only one does.
- Use only well-established, widely documented facts you are certain of. Avoid disputed "firsts", precise statistics, box-office or chart figures, recent events, and anything you are unsure about.
- Never put the response, or an obvious form of it, in the clue.
- 8 to 35 words, written to be read aloud. No multiple choice.
- response: the short, standard answer (1-5 words), without "What is".
- alternates: other forms a fair judge should accept, such as alternate spellings, a famous person's surname alone, or a well-known short title. Empty if none. Never include answers that are wrong but related.
- funFact: one short, true sentence that adds delight when the answer is revealed. Don't repeat the clue.
- Family-friendly.`;

export function difficultyLabel(index: number, of = 5): string {
  if (index === 0) return `1 of ${of} (easiest)`;
  if (index === of - 1) return `${of} of ${of} (hardest)`;
  return `${index + 1} of ${of}`;
}

export interface CategoryBrief {
  title: string;
  description: string;
  roundIndex: number;
  roundCount: number;
  values: number[];
  audience: string;
  options?: GenOptions;
}

function categoryHeader(c: CategoryBrief): string {
  return [
    `Category: "${c.title}"`,
    `What it covers: ${c.description || 'Whatever the title suggests.'}`,
    `Players: ${audienceText(c.audience)}`,
  ].join('\n');
}

export function writeCategoryPrompt(c: CategoryBrief, avoidResponses: string[]): Prompt {
  return {
    system: CLUE_RULES,
    user: [
      categoryHeader(c),
      `This is round ${c.roundIndex + 1} of ${c.roundCount}${c.roundIndex === 1 ? ' (the harder round)' : ''}.`,
      '',
      `Write 5 clues in order of increasing difficulty for the values ${c.values.map((v) => `$${v}`).join(', ')}. The cheapest should be gettable by most players; the most expensive should challenge the best player in the room.`,
      'Then write 1 spare clue of medium difficulty in the same category. It is only used if another clue gets thrown out.',
      avoidResponses.length > 0 &&
        `These responses are already used elsewhere on the board, so don't use them: ${avoidResponses.join('; ')}`,
      c.options && extras(c.options),
    ]
      .filter(Boolean)
      .join('\n'),
  };
}

export interface CheckItem {
  index: number;
  difficulty: string;
  clue: string;
  response: string;
  alternates: string[];
  funFact: string;
}

export function checkPrompt(c: Pick<CategoryBrief, 'title' | 'description' | 'audience'>, items: CheckItem[]): Prompt {
  return {
    system: `You are a meticulous fact-checker for a family quiz show. You will see clues with their intended responses. Flag a clue (ok: false) if ANY of these is true:
1. The response is not correct for the clue, or any fact in the clue is wrong or doubtful.
2. Another reasonable response would also fit the clue (it is ambiguous).
3. The clue gives away the response (contains it or an obvious form of it).
4. The fun fact is false or doubtful.
5. It is not family-friendly or doesn't fit the category.
If you are not sure a fact is right, flag it. Otherwise ok: true and problem: "". Describe each problem in one short sentence. Return a result for every index.`,
    user: `${categoryHeader({ ...c, roundIndex: 0, roundCount: 1, values: [] })}\n\nClues:\n${JSON.stringify(items, null, 1)}`,
  };
}

export interface FixItem {
  index: number;
  difficulty: string;
  oldClue: string;
  oldResponse: string;
  problem: string;
}

export function fixPrompt(c: CategoryBrief, items: FixItem[], keepResponses: string[]): Prompt {
  return {
    system: `${CLUE_RULES}\n\nYou are replacing clues that a fact-checker rejected.`,
    user: [
      categoryHeader(c),
      '',
      'Write a new clue for each of these slots, at the stated difficulty. Prefer a completely different fact over patching the old clue, and make sure the new clue avoids the problem noted.',
      JSON.stringify(items, null, 1),
      keepResponses.length > 0 && `Do not use any of these as responses (already used): ${keepResponses.join('; ')}`,
      c.options && extras(c.options),
      'Return one clue per index, using the same index numbers.',
    ]
      .filter(Boolean)
      .join('\n'),
  };
}

export type SingleKind = 'final' | 'tiebreaker' | 'replacement';

export function singleCluePrompt(
  c: CategoryBrief,
  kind: SingleKind,
  avoidResponses: string[],
  replacementIndex = 2,
): Prompt {
  const ask: Record<SingleKind, string> = {
    final:
      'Write the Final clue for this category. It should be harder than the regular rounds but gettable by thinking it through: a satisfying "aha" moment. It must have exactly one correct response.',
    tiebreaker:
      'Write a tiebreaker clue for this category: medium-hard, quick to answer, with exactly one correct response.',
    replacement: `Write one replacement clue for this category at difficulty ${difficultyLabel(replacementIndex)}.`,
  };
  return {
    system: CLUE_RULES,
    user: [
      categoryHeader(c),
      '',
      ask[kind],
      avoidResponses.length > 0 && `Do not use any of these as the response: ${avoidResponses.join('; ')}`,
      c.options && extras(c.options),
    ]
      .filter(Boolean)
      .join('\n'),
  };
}

export function judgePrompt(args: {
  category: string;
  clue: string;
  response: string;
  alternates: string[];
  given: string;
}): Prompt {
  return {
    system: `You are the judge at a family quiz-show night. Decide whether a player's response should be accepted for the clue. The player typed it on a phone, or the host typed what they heard. Judge like a fair game-show judge:
- Accept misspellings and phonetic spellings, missing or extra articles, singular vs. plural, a famous person's surname alone, and equivalent names or titles.
- Accept responses that are more specific than needed if they are still right.
- Reject a different word or name, even one spelled almost the same (Mitten for Kitten, Front for Frost, Austria for Australia), and a different number or year.
- Reject responses that are too vague, or only partly right when the missing part matters.
- Ignore "What is..." phrasing.
Keep your reasoning to one sentence.`,
    user: [
      `Category: ${args.category}`,
      `Clue: ${args.clue}`,
      `Correct response: ${args.response}`,
      args.alternates.length > 0 && `Also acceptable: ${args.alternates.join('; ')}`,
      `The player said: ${args.given}`,
    ]
      .filter(Boolean)
      .join('\n'),
  };
}
