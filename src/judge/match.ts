// Instant, offline answer checking against the answer card: exact answers,
// "What is…", articles, plurals, number words, and only the spelling slips that
// can't turn one word into another. "Mitten" is never a typo for "Kitten".

const NUMBER_WORDS: Record<string, string> = {
  zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9',
  ten: '10', eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15', sixteen: '16',
  seventeen: '17', eighteen: '18', nineteen: '19', twenty: '20', hundred: '100', thousand: '1000',
  first: '1st', second: '2nd', third: '3rd', fourth: '4th', fifth: '5th',
};

export function normalize(input: string): string {
  let t = input.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  t = t.replace(/&/g, ' and ').replace(/[’'`]/g, '');
  t = t.replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  // Drop the question form: "what is…", "who are…", "what's…", "who's…"
  t = t.replace(/^(what|who|where|when|which)\s+(is|are|was|were)\s+/, '');
  t = t.replace(/^(whats|whos|wheres|whens)\s+/, '');
  const words = t
    .split(' ')
    .filter((w) => w && !['a', 'an', 'the'].includes(w))
    .map((w) => NUMBER_WORDS[w] ?? w)
    // Treat simple plurals as singular: "candy canes" ≈ "candy cane".
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
  return words.join(' ');
}

/** Folds common sound-alike spellings together: "rudolf" ≈ "rudolph", "carribou" ≈ "caribou". */
function soundFold(s: string): string {
  return s.replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/(.)\1+/g, '$1');
}

/** How many spelling slips we forgive for an answer this long (letters, no spaces). */
function allowedSlips(length: number): number {
  if (length < 5) return 0;
  if (length < 12) return 1;
  if (length < 16) return 2;
  return 3;
}

const VOWELS = new Set([...'aeiouy']);
/** Consonants that sound the same in a misspelling: Wenseslas, Krampuz. */
const SOUND_ALIKE = new Set(['ck', 'kc', 'cs', 'sc', 'sz', 'zs']);
const NO = 99;
const isDigit = (ch: string) => ch >= '0' && ch <= '9';
const digitsOf = (s: string) => s.replace(/[^0-9]/g, '');

/**
 * Counts the spelling slips between what was given and the card, where only
 * harmless slips count: a vowel added, dropped or changed (Raindeer, Hogmany),
 * a silent h dropped (Narwal), two letters swapped (Tinsle), and in longer
 * answers a stray consonant (Pointsettia). Swapping one consonant for another
 * makes a different word (Front, Frost), so in short answers that never counts.
 */
function slips(given: string, card: string): number {
  const long = card.length >= 8;
  const veryLong = card.length >= 10;
  const addOrDrop = (ch: string) => (isDigit(ch) ? NO : VOWELS.has(ch) || ch === 'h' || long ? 1 : NO);
  const change = (a: string, b: string) => {
    if (a === b) return 0;
    if (isDigit(a) || isDigit(b)) return NO;
    if (VOWELS.has(a) && VOWELS.has(b)) return 1;
    if (SOUND_ALIKE.has(a + b)) return 1;
    return veryLong ? 1 : NO;
  };
  const d: number[][] = Array.from({ length: given.length + 1 }, () => new Array<number>(card.length + 1).fill(0));
  for (let i = 1; i <= given.length; i++) d[i][0] = Math.min(NO, d[i - 1][0] + addOrDrop(given[i - 1]));
  for (let j = 1; j <= card.length; j++) d[0][j] = Math.min(NO, d[0][j - 1] + addOrDrop(card[j - 1]));
  for (let i = 1; i <= given.length; i++) {
    for (let j = 1; j <= card.length; j++) {
      const a = given[i - 1];
      const b = card[j - 1];
      let best = Math.min(d[i - 1][j] + addOrDrop(a), d[i][j - 1] + addOrDrop(b), d[i - 1][j - 1] + change(a, b));
      const swapped = i > 1 && j > 1 && a === card[j - 2] && given[i - 2] === b && a !== b;
      if (swapped && !isDigit(a) && !isDigit(b)) best = Math.min(best, d[i - 2][j - 2] + 1);
      d[i][j] = Math.min(NO, best);
    }
  }
  return d[given.length][card.length];
}

function isSlipOf(given: string, card: string): boolean {
  const allowed = allowedSlips(card.length);
  if (!allowed) return false;
  // A different first letter is a different word: Mitten, Kitten; Poland, Holland.
  if (given[0] !== card[0]) return false;
  // Numbers must be exact: Gemini 6 is not Gemini 7.
  if (digitsOf(given) !== digitsOf(card)) return false;
  return slips(given, card) <= allowed;
}

/**
 * 'exact': the answer on the card, or a listed alternate, give or take "What
 * is…", articles, plurals and number words. 'typo': the same, with a harmless
 * spelling slip. 'no': not on the card (it may still be right if said another
 * way; the AI judge can tell).
 */
export type AnswerCheck = 'exact' | 'typo' | 'no';

export function checkAnswer(given: string, response: string, alternates: string[] = []): AnswerCheck {
  const g = normalize(given);
  if (!g) return 'no';
  let verdict: AnswerCheck = 'no';
  for (const candidate of [response, ...alternates]) {
    const c = normalize(candidate);
    if (!c) continue;
    if (g === c) return 'exact';
    const gs = soundFold(g.replace(/ /g, ''));
    const cs = soundFold(c.replace(/ /g, ''));
    if (gs === cs || isSlipOf(gs, cs)) verdict = 'typo';
  }
  return verdict;
}

export type LocalVerdict = 'match' | 'unsure';

/** 'match' if the response is on the card (allowing harmless slips), otherwise 'unsure'. */
export function localMatch(given: string, response: string, alternates: string[] = []): LocalVerdict {
  return checkAnswer(given, response, alternates) === 'no' ? 'unsure' : 'match';
}

/** True if the clue text gives away the response (used to vet generated clues). */
export function clueContainsResponse(clue: string, response: string): boolean {
  const r = normalize(response);
  if (r.length < 3) return false;
  const c = ` ${normalize(clue)} `;
  return c.includes(` ${r} `);
}
