// End-of-game awards, worked out from the game's event log.
import { createGame, tryApply } from './engine/engine';
import type { Board, GameConfig, GameEvent } from './engine/types';
import { money } from './format';

export interface Award {
  id: 'quickest' | 'most-right' | 'golden' | 'bravest';
  title: string;
  teamIds: string[];
  detail: string;
}

/** Everyone who shares the best score; nobody if the best isn't worth an award. */
function best(scores: Record<string, number>, better: (a: number, b: number) => boolean, worthIt: (n: number) => boolean): string[] {
  let top: number | null = null;
  for (const n of Object.values(scores)) if (top === null || better(n, top)) top = n;
  if (top === null || !worthIt(top)) return [];
  return Object.keys(scores).filter((id) => scores[id] === top);
}

export function computeAwards(board: Board, config: GameConfig, events: GameEvent[]): Award[] {
  let state = createGame(board, config);
  const quickest: Record<string, number> = {};
  const right: Record<string, number> = {};
  const golden: Record<string, number> = {};
  const wagers: Record<string, number> = {};

  for (const event of events) {
    const before = state;
    const result = tryApply(state, event);
    if (!result.ok) break;
    state = result.state;
    if (event.type === 'BUZZ' && typeof event.ms === 'number') {
      quickest[event.teamId] = Math.min(quickest[event.teamId] ?? Infinity, event.ms);
    }
    if (event.type === 'RULE' && event.correct && before.phase.kind === 'clue' && before.phase.clue.source === 'board') {
      const teamId = before.phase.clue.answeringTeamId;
      if (teamId) {
        right[teamId] = (right[teamId] ?? 0) + 1;
        if (before.phase.clue.isWager) golden[teamId] = (golden[teamId] ?? 0) + 1;
      }
    }
    if (event.type === 'FINAL_RULE' && state.phase.kind === 'finalReveal') {
      wagers[event.teamId] = state.phase.wagers[event.teamId] ?? 0;
    }
  }

  const awards: Award[] = [];
  const fast = best(quickest, (a, b) => a < b, () => true);
  if (fast.length > 0) {
    awards.push({ id: 'quickest', title: 'Quickest on the buzzer', teamIds: fast, detail: `${(quickest[fast[0]] / 1000).toFixed(2)} s` });
  }
  const most = best(right, (a, b) => a > b, (n) => n >= 2);
  if (most.length > 0 && most.length < config.teams.length) {
    awards.push({ id: 'most-right', title: 'Most right answers', teamIds: most, detail: `${right[most[0]]} right` });
  }
  const shiny = Object.keys(golden);
  if (shiny.length > 0) {
    awards.push({
      id: 'golden',
      title: 'Golden touch',
      teamIds: shiny,
      detail: shiny.length === 1 && golden[shiny[0]] > 1 ? `${golden[shiny[0]]} Golden Ornaments` : 'Won a Golden Ornament',
    });
  }
  const brave = best(wagers, (a, b) => a > b, (n) => n > 0);
  if (brave.length > 0) {
    awards.push({ id: 'bravest', title: 'Bravest Final wager', teamIds: brave, detail: money(wagers[brave[0]]) });
  }
  return awards;
}
