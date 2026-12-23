import { describe, expect, it } from 'vitest';
import { applyEvent, createGame } from '../engine/engine';
import type { Board, GameConfig, GameEvent, GameState } from '../engine/types';
import {
  EMPTY_INBOX,
  handlePhoneMessage,
  joinUrl,
  makeRoomCode,
  normalizeCode,
  phoneView,
  PUBLIC_SITE,
  type PhoneInbox,
} from './protocol';

function makeBoard(roundCount = 1): Board {
  const rounds = Array.from({ length: roundCount }, (_, r) => ({
    categories: Array.from({ length: 6 }, (_, c) => ({
      id: `r${r}c${c}`,
      title: `Category ${r}-${c}`,
      clues: Array.from({ length: 5 }, (_, i) => ({
        id: `r${r}c${c}q${i}`,
        value: (i + 1) * 200 * (r + 1),
        clue: `Clue ${r}-${c}-${i}`,
        response: `SECRET-${r}-${c}-${i}`,
        alternates: [`ALSO-SECRET-${r}-${c}-${i}`],
        funFact: '',
      })),
      spare: { clue: 'Spare clue', response: 'SECRET-spare', alternates: [], funFact: '' },
    })),
    wagerClueIds: ['r0c0q3'],
  }));
  return {
    version: 1,
    id: 'test',
    createdAt: '2026-12-22',
    rounds,
    final: { category: 'Final', clue: 'Final clue', response: 'SECRET-final', alternates: ['SECRET-final-alt'], funFact: 'SECRET-fact' },
    tiebreaker: { category: 'Tie', clue: 'Tie clue', response: 'SECRET-tie', alternates: [], funFact: '' },
  };
}

const config: GameConfig = {
  teams: [
    { id: 'A', name: 'Team A', members: ['Ann', 'Al'], color: 'red' },
    { id: 'B', name: 'Team B', members: ['Bo'], color: 'green' },
    { id: 'C', name: 'Team C', members: [], color: 'gold' },
  ],
  buzzSeconds: 5,
  finalSeconds: 30,
  firstTeamId: 'A',
};

const play = (state: GameState, ...events: GameEvent[]) => events.reduce(applyEvent, state);
const start = () => createGame(makeBoard(), config);

/** Feeds a phone message through, applying whatever it turns into. */
function fromPhone(state: GameState, inbox: PhoneInbox, msg: unknown) {
  const out = handlePhoneMessage(state, inbox, msg);
  return { state: out.event ? applyEvent(state, out.event) : state, inbox: out.inbox ?? inbox, out };
}

describe('what phones see', () => {
  it('never includes a correct answer, alternate or fun fact, at any point in a game', () => {
    let s = start();
    let inbox = EMPTY_INBOX;
    const seen: string[] = [];
    const look = () => seen.push(JSON.stringify(phoneView(s, inbox)));
    look();
    for (const step of [
      { type: 'SELECT_CLUE', clueId: 'r0c1q0' },
      { type: 'OPEN_BUZZERS' },
      { type: 'BUZZ', teamId: 'B' },
      { type: 'RULE', correct: false },
      { type: 'SHOW_ANSWER' },
      { type: 'CONTINUE' },
      { type: 'SELECT_CLUE', clueId: 'r0c0q3' },
      { type: 'SET_WAGER', amount: 500 },
      { type: 'RULE', correct: true },
      { type: 'CONTINUE' },
      { type: 'ADJUST_SCORE', teamId: 'B', delta: 300 },
      { type: 'END_ROUND' },
      { type: 'NEXT_ROUND' },
    ] as GameEvent[]) {
      s = play(s, step);
      look();
    }
    expect(s.phase.kind).toBe('finalWagers');
    inbox = fromPhone(s, inbox, { type: 'wager', teamId: 'A', key: 'final', amount: 100, id: 'w1' }).inbox;
    look();
    s = play(s, { type: 'FINAL_SHOW_CLUE' });
    inbox = fromPhone(s, inbox, { type: 'answer', teamId: 'A', text: 'a guess', id: 'a1' }).inbox;
    look();
    s = play(s, { type: 'FINAL_START_REVEAL' }, { type: 'FINAL_RULE', teamId: 'B', correct: true, wager: 100 });
    look();
    s = play(s, { type: 'FINAL_RULE', teamId: 'A', correct: false, wager: 100 }, { type: 'FINISH_GAME' });
    look();
    expect(s.phase.kind).toBe('gameOver');
    for (const json of seen) expect(json).not.toMatch(/SECRET/);
    // ...and nobody's wager or answer goes out to the other phones either.
    for (const json of seen) expect(json).not.toMatch(/a guess|"amount"/);
  });

  it('shows the Final clue only once it is on the TV', () => {
    let s = play(start(), { type: 'ADJUST_SCORE', teamId: 'A', delta: 1000 }, { type: 'END_ROUND' }, { type: 'NEXT_ROUND' });
    expect(JSON.stringify(phoneView(s))).not.toContain('Final clue');
    s = play(s, { type: 'FINAL_SHOW_CLUE' });
    const view = phoneView(s);
    expect(view.scene).toMatchObject({ kind: 'finalClue', clue: 'Final clue', eligible: ['A'] });
  });
});

describe('buzzing in from a phone', () => {
  const reading = () => play(start(), { type: 'SELECT_CLUE', clueId: 'r0c1q0' });

  it('only counts while the buzzers are open, for the clue on screen', () => {
    const early = handlePhoneMessage(reading(), EMPTY_INBOX, { type: 'buzz', teamId: 'B', key: 'r0c1q0' });
    expect(early).toEqual({});
    const open = play(reading(), { type: 'OPEN_BUZZERS' });
    expect(handlePhoneMessage(open, EMPTY_INBOX, { type: 'buzz', teamId: 'B', key: 'r0c0q0' })).toEqual({});
    expect(handlePhoneMessage(open, EMPTY_INBOX, { type: 'buzz', teamId: 'B', key: 'r0c1q0' })).toEqual({
      event: { type: 'BUZZ', teamId: 'B' },
    });
  });

  it('the first phone in wins; a team that missed is locked out', () => {
    let s = play(reading(), { type: 'OPEN_BUZZERS' });
    s = fromPhone(s, EMPTY_INBOX, { type: 'buzz', teamId: 'C', key: 'r0c1q0' }).state;
    const late = fromPhone(s, EMPTY_INBOX, { type: 'buzz', teamId: 'A', key: 'r0c1q0' });
    expect(late.out).toEqual({});
    expect(s.phase.kind === 'clue' && s.phase.clue.answeringTeamId).toBe('C');
    s = play(s, { type: 'RULE', correct: false });
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'buzz', teamId: 'C', key: 'r0c1q0' })).toEqual({});
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'buzz', teamId: 'A', key: 'r0c1q0' }).event).toEqual({ type: 'BUZZ', teamId: 'A' });
  });

  it('ignores junk and unknown teams', () => {
    const s = play(reading(), { type: 'OPEN_BUZZERS' });
    for (const junk of [null, 'buzz', 42, {}, { type: 'buzz' }, { type: 'buzz', teamId: 'Z', key: 'r0c1q0' }, { type: 'nope', teamId: 'A' }]) {
      expect(handlePhoneMessage(s, EMPTY_INBOX, junk)).toEqual({});
    }
  });
});

describe('wagers and answers from phones', () => {
  it('a Golden Ornament wager comes from the team that found it, within the limits', () => {
    const s = play(start(), { type: 'SELECT_CLUE', clueId: 'r0c0q3' });
    expect(phoneView(s).scene).toMatchObject({ kind: 'wager', teamId: 'A', min: 5, max: 1000 });
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'wager', teamId: 'B', key: 'r0c0q3', amount: 100 })).toEqual({});
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'wager', teamId: 'A', key: 'r0c0q3', amount: 1001 })).toEqual({});
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'wager', teamId: 'A', key: 'r0c0q3', amount: 2.5 })).toEqual({});
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'wager', teamId: 'A', key: 'r0c0q3', amount: 600 })).toEqual({
      event: { type: 'SET_WAGER', amount: 600 },
    });
  });

  it('Final wagers wait in the inbox until the clue is shown, and only up to the score', () => {
    let s = play(
      start(),
      { type: 'ADJUST_SCORE', teamId: 'A', delta: 1000 },
      { type: 'ADJUST_SCORE', teamId: 'B', delta: 400 },
      { type: 'END_ROUND' },
      { type: 'NEXT_ROUND' },
    );
    let inbox = EMPTY_INBOX;
    expect(fromPhone(s, inbox, { type: 'wager', teamId: 'C', key: 'final', amount: 0, id: 'x' }).out).toEqual({});
    expect(fromPhone(s, inbox, { type: 'wager', teamId: 'B', key: 'final', amount: 401, id: 'x' }).out).toEqual({});
    expect(fromPhone(s, inbox, { type: 'wager', teamId: 'B', key: 'final', amount: 100 }).out).toEqual({});
    inbox = fromPhone(s, inbox, { type: 'wager', teamId: 'B', key: 'final', amount: 400, id: 'w1' }).inbox;
    inbox = fromPhone(s, inbox, { type: 'wager', teamId: 'B', key: 'final', amount: 250, id: 'w2' }).inbox;
    expect(inbox.wagers).toEqual({ B: { amount: 250, id: 'w2' } });
    expect(phoneView(s, inbox).scene).toMatchObject({ kind: 'finalWagers', locked: { B: 'w2' }, max: { A: 1000, B: 400 } });

    s = play(s, { type: 'FINAL_SHOW_CLUE' });
    expect(fromPhone(s, inbox, { type: 'wager', teamId: 'A', key: 'final', amount: 5, id: 'late' }).out).toEqual({});
    inbox = fromPhone(s, inbox, { type: 'answer', teamId: 'A', text: '  What   is\nfrankincense? ', id: 'a1' }).inbox;
    expect(inbox.answers).toEqual({ A: { text: 'What is frankincense?', id: 'a1' } });
    expect(phoneView(s, inbox).scene).toMatchObject({ answered: { A: 'a1' }, locked: { B: 'w2' } });
    inbox = fromPhone(s, inbox, { type: 'answer', teamId: 'A', text: '   ', id: 'a2' }).inbox;
    expect(inbox.answers).toEqual({});
    expect(fromPhone(s, inbox, { type: 'answer', teamId: 'C', text: 'sneaky', id: 'a3' }).out).toEqual({});
    expect(fromPhone(s, inbox, { type: 'answer', teamId: 'A', text: 'x'.repeat(500), id: 'a4' }).inbox.answers.A.text).toHaveLength(120);

    s = play(s, { type: 'FINAL_START_REVEAL' });
    expect(fromPhone(s, inbox, { type: 'answer', teamId: 'A', text: 'too late', id: 'a5' }).out).toEqual({});
  });
});

describe('room codes and the join link', () => {
  it('codes are four letters with no vowels, and typing them is forgiving', () => {
    for (let i = 0; i < 200; i++) expect(makeRoomCode()).toMatch(/^[BCDFGHJKLMNPQRSTVWXZ]{4}$/);
    expect(makeRoomCode(() => 0.999999)).toBe('ZZZZ');
    expect(normalizeCode(' bx-q7z9k ')).toBe('BXQZ');
  });

  it('phones go to this site, or to the public one from a local copy', () => {
    const at = (href: string) => {
      const u = new URL(href);
      return { protocol: u.protocol, hostname: u.hostname, origin: u.origin, pathname: u.pathname };
    };
    expect(joinUrl('BXQZ', at('https://yuletide-showdown.vercel.app/'))).toBe('https://yuletide-showdown.vercel.app/?join=BXQZ');
    expect(joinUrl('BXQZ', at('https://example.com/games/index.html'))).toBe('https://example.com/games/?join=BXQZ');
    expect(joinUrl('BXQZ', at('http://localhost:4173/'))).toBe(`${PUBLIC_SITE}?join=BXQZ`);
    expect(joinUrl('BXQZ', at('file:///Users/someone/Yuletide%20Showdown.html'))).toBe(`${PUBLIC_SITE}?join=BXQZ`);
  });
});
