// Instant, offline answer checking. Catches the easy cases (exact answers,
// "What is…", articles, small typos) so the AI judge is only asked about the
// genuinely unclear ones.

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

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** Folds common sound-alike spellings together: "rudolf" ≈ "rudolph". */
function soundFold(s: string): string {
  return s.replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/(.)\1+/g, '$1');
}

/** How many typos we forgive for an answer of this length. */
function allowedTypos(length: number): number {
  if (length < 4) return 0;
  if (length < 8) return 1;
  if (length < 14) return 2;
  return 3;
}

export type LocalVerdict = 'match' | 'unsure';

/**
 * 'match' means the response is clearly the expected answer (or an accepted
 * variant). 'unsure' means it's worth asking the AI judge.
 */
export function localMatch(given: string, response: string, alternates: string[] = []): LocalVerdict {
  const g = normalize(given);
  if (!g) return 'unsure';
  for (const candidate of [response, ...alternates]) {
    const c = normalize(candidate);
    if (!c) continue;
    if (g === c) return 'match';
    const gs = soundFold(g.replace(/ /g, ''));
    const cs = soundFold(c.replace(/ /g, ''));
    if (gs === cs) return 'match';
    if (levenshtein(gs, cs) <= allowedTypos(cs.length)) return 'match';
  }
  return 'unsure';
}

/** True if the clue text gives away the response (used to vet generated clues). */
export function clueContainsResponse(clue: string, response: string): boolean {
  const r = normalize(response);
  if (r.length < 3) return false;
  const c = ` ${normalize(clue)} `;
  return c.includes(` ${r} `);
}
