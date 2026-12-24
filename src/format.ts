export function money(n: number): string {
  const s = `$${Math.abs(n).toLocaleString('en-US')}`;
  return n < 0 ? `−${s}` : s;
}

/**
 * The swashy display font draws 0 like a small o and 1 like an I, so an
 * answer with numbers in it ("H0H 0H0", "Apollo 8") gets a plainer font.
 */
export function answerFont(text: string): string {
  return /[0-9]/.test(text) ? ' has-digits' : '';
}

export function signedMoney(n: number): string {
  return n > 0 ? `+${money(n)}` : money(n);
}

export const TEAM_COLORS = ['#d7263d', '#2e9e5b', '#f2c14e', '#3a86ff', '#9b5de5', '#ff8c42', '#00b8a9', '#f15bb5'];

export const DEFAULT_TEAM_NAMES = ['Team Rudolph', 'Team Frosty', 'Team Jingle', 'Team Tinsel', 'Team Sugarplum', 'Team Cocoa', 'Team Holly', 'Team Mistletoe'];
