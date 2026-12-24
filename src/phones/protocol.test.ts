import { describe, expect, it } from 'vitest';
import { applyEvent, createGame } from '../engine/engine';
import type { Board, GameConfig, GameEvent, GameState } from '../engine/types';
import {
  EMPTY_INBOX,
  handlePhoneMessage,
  joinUrl,
  lobbyView,
  makeRoomCode,
  normalizeCode,
  phoneView,
  PUBLIC_SITE,
  settleRace,
  turnKey,
  type PhoneAction,
  type PhoneInbox,
  type PhoneScene,
  type TypedAnswer,
  teamsStillWagering,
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
        funFact: `FACT-${r}-${c}-${i}`,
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

const NONE: PhoneAction = { kind: 'none' };
const play = (state: GameState, ...events: GameEvent[]) => events.reduce(applyEvent, state);
const start = () => createGame(makeBoard(), config);
const turn = (s: GameState) => (s.phase.kind === 'clue' ? turnKey(s.phase.clue) : '');
const scene = <K extends PhoneScene['kind']>(s: PhoneScene, kind: K) => {
  expect(s.kind).toBe(kind);
  return s as Extract<PhoneScene, { kind: K }>;
};

/** Feeds a phone message through, applying whatever it turns into. */
function fromPhone(state: GameState, inbox: PhoneInbox, msg: unknown) {
  const out = handlePhoneMessage(state, inbox, msg);
  return {
    state: out.kind === 'event' ? applyEvent(state, out.event) : out.kind === 'buzz' ? applyEvent(state, { type: 'BUZZ', teamId: out.teamId }) : state,
    inbox: out.kind === 'inbox' ? out.inbox : inbox,
    out,
  };
}

describe('what phones see', () => {
  it('shows an answer only once it is on the TV, and never an alternate', () => {
    let s = start();
    let inbox = EMPTY_INBOX;
    const seen: { json: string; onTv: string | null }[] = [];
    const look = () => {
      const p = s.phase;
      const onTv =
        p.kind === 'clue' && p.clue.revealed ? p.clue.content.response : p.kind === 'finalReveal' && p.index >= p.order.length ? 'SECRET-final' : null;
      seen.push({ json: JSON.stringify(phoneView(s, inbox)), onTv });
    };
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
    s = play(s, { type: 'FINAL_RULE', teamId: 'A', correct: false, wager: 100 });
    look();
    s = play(s, { type: 'FINISH_GAME' });
    look();
    expect(s.phase.kind).toBe('gameOver');

    for (const { json, onTv } of seen) {
      for (const secret of json.match(/(ALSO-)?SECRET-[\w-]+/g) ?? []) expect(secret).toBe(onTv);
      // ...and nobody's wager or Final answer goes out to the other phones either.
      expect(json).not.toMatch(/a guess|"amount"/);
    }
    // The answers did go out once they were on the TV.
    expect(seen.some((v) => v.json.includes('SECRET-0-1-0') && v.json.includes('FACT-0-1-0'))).toBe(true);
    expect(seen.some((v) => v.json.includes('SECRET-final'))).toBe(true);
  });

  it('shows the Final clue only once it is on the TV', () => {
    let s = play(start(), { type: 'ADJUST_SCORE', teamId: 'A', delta: 1000 }, { type: 'END_ROUND' }, { type: 'NEXT_ROUND' });
    expect(JSON.stringify(phoneView(s))).not.toContain('Final clue');
    s = play(s, { type: 'FINAL_SHOW_CLUE' });
    expect(phoneView(s).scene).toMatchObject({ kind: 'finalClue', clue: 'Final clue', eligible: ['A'] });
  });

  it('follows the TV through its join screen and round intro before the board', () => {
    const s = start();
    expect(phoneView(s, EMPTY_INBOX, { screen: 'lobby' }).scene).toEqual({ kind: 'lobby' });
    expect(phoneView(s, EMPTY_INBOX, { screen: 'intro' }).scene).toEqual({ kind: 'intro', title: 'Round One' });
    expect(phoneView(s).scene).toMatchObject({ kind: 'board', pickerId: 'A' });
  });

  it('lets phones pick a team from the setup screen, as the teams are typed in', () => {
    const view = lobbyView([...config.teams, { id: 'D', name: '  ', members: [], color: 'blue' }]);
    expect(view.scene).toEqual({ kind: 'lobby' });
    expect(view.teams.map((t) => [t.id, t.score])).toEqual([
      ['A', 0],
      ['B', 0],
      ['C', 0],
    ]);
  });
});

describe('picking a present from a phone', () => {
  it('only the team in control, only a wrapped present, only while the board is on the TV', () => {
    const s = start();
    const board = scene(phoneView(s).scene, 'board').board;
    expect(board).toHaveLength(6);
    expect(board[0]).toMatchObject({ title: 'Category 0-0' });
    expect(board[0].cells[0]).toEqual({ id: 'r0c0q0', value: 200, open: true });
    // Which presents hide a Golden Ornament stays a surprise.
    expect(JSON.stringify(board)).not.toMatch(/wager|golden/i);

    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'pick', teamId: 'B', clueId: 'r0c0q0' })).toEqual(NONE);
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'pick', teamId: 'A', clueId: 'nope' })).toEqual(NONE);
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'pick', teamId: 'A', clueId: 'r0c0q0' }, { screen: 'intro' })).toEqual(NONE);
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'pick', teamId: 'A', clueId: 'r0c0q0' })).toEqual({
      kind: 'pick',
      clueId: 'r0c0q0',
      afterClue: false,
    });
    const used = play(s, { type: 'SELECT_CLUE', clueId: 'r0c0q0' }, { type: 'SHOW_ANSWER' }, { type: 'CONTINUE' });
    expect(handlePhoneMessage(used, EMPTY_INBOX, { type: 'pick', teamId: 'A', clueId: 'r0c0q0' })).toEqual(NONE);
    expect(scene(phoneView(used).scene, 'board').board[0].cells[0].open).toBe(false);
  });

  it('the winner can pick the next present while the answer is still on screen', () => {
    const s = play(start(), { type: 'SELECT_CLUE', clueId: 'r0c1q0' }, { type: 'OPEN_BUZZERS' }, { type: 'BUZZ', teamId: 'B' }, { type: 'RULE', correct: true });
    const done = scene(phoneView(s).scene, 'clue');
    expect(done).toMatchObject({ stage: 'done', pickerId: 'B', winnerId: 'B', answer: 'SECRET-0-1-0', funFact: 'FACT-0-1-0' });
    expect(done.board?.[1].cells[0].open).toBe(false);
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'pick', teamId: 'A', clueId: 'r0c2q0' })).toEqual(NONE);
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'pick', teamId: 'B', clueId: 'r0c1q0' })).toEqual(NONE);
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'pick', teamId: 'B', clueId: 'r0c2q0' })).toEqual({
      kind: 'pick',
      clueId: 'r0c2q0',
      afterClue: true,
    });
  });
});

describe('buzzing in from a phone', () => {
  const reading = () => play(start(), { type: 'SELECT_CLUE', clueId: 'r0c1q0' });

  it('only counts while the buzzers are open, for this race', () => {
    const r = reading();
    expect(handlePhoneMessage(r, EMPTY_INBOX, { type: 'buzz', teamId: 'B', turn: turn(r), ms: 300 })).toEqual(NONE);
    const open = play(r, { type: 'OPEN_BUZZERS' });
    expect(handlePhoneMessage(open, EMPTY_INBOX, { type: 'buzz', teamId: 'B', turn: 'r0c0q0:0:x', ms: 300 })).toEqual(NONE);
    expect(handlePhoneMessage(open, EMPTY_INBOX, { type: 'buzz', teamId: 'B', turn: turn(open), ms: 312.6 })).toEqual({
      kind: 'buzz',
      teamId: 'B',
      turn: turn(open),
      ms: 313,
    });
    // A junk time is dropped, but the buzz still counts.
    for (const ms of [-5, 'fast', Number.NaN, 1e9, null, undefined]) {
      expect(handlePhoneMessage(open, EMPTY_INBOX, { type: 'buzz', teamId: 'B', turn: turn(open), ms })).toMatchObject({ kind: 'buzz', ms: null });
    }
  });

  it('each wrong answer starts a new race, without the team that missed', () => {
    let s = play(reading(), { type: 'OPEN_BUZZERS' });
    const first = turn(s);
    s = fromPhone(s, EMPTY_INBOX, { type: 'buzz', teamId: 'C', turn: first, ms: 400 }).state;
    expect(fromPhone(s, EMPTY_INBOX, { type: 'buzz', teamId: 'A', turn: first, ms: 300 }).out).toEqual(NONE);
    s = play(s, { type: 'RULE', correct: false });
    const second = turn(s);
    expect(second).not.toBe(first);
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'buzz', teamId: 'C', turn: second, ms: 200 })).toEqual(NONE);
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'buzz', teamId: 'A', turn: first, ms: 200 })).toEqual(NONE);
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'buzz', teamId: 'A', turn: second, ms: 200 })).toMatchObject({ kind: 'buzz', teamId: 'A' });
  });

  it('a swapped-in clue is a fresh race', () => {
    const s = play(reading(), { type: 'OPEN_BUZZERS' });
    const swapped = play(s, { type: 'REPLACE_CLUE', content: { clue: 'A brand new clue', response: 'x', alternates: [], funFact: '' } }, { type: 'OPEN_BUZZERS' });
    expect(turn(swapped)).not.toBe(turn(s));
  });

  it('the quickest reaction wins, whoever arrives first; phones that say nothing go last', () => {
    expect(
      settleRace('t', [
        { teamId: 'A', ms: 480 },
        { teamId: 'C', ms: null },
        { teamId: 'B', ms: 350 },
      ]).times.map((t) => t.teamId),
    ).toEqual(['B', 'A', 'C']);
    expect(
      settleRace('t', [
        { teamId: 'C', ms: null },
        { teamId: 'A', ms: null },
      ]).times.map((t) => t.teamId),
    ).toEqual(['C', 'A']);
  });

  it('phones see the times for the race just run, and not after', () => {
    let s = play(reading(), { type: 'OPEN_BUZZERS' }, { type: 'BUZZ', teamId: 'B' });
    const race = settleRace(turn(s), [
      { teamId: 'B', ms: 350 },
      { teamId: 'A', ms: 420 },
    ]);
    expect(scene(phoneView(s, EMPTY_INBOX, { race }).scene, 'clue').times).toEqual(race.times);
    s = play(s, { type: 'RULE', correct: false });
    expect(scene(phoneView(s, EMPTY_INBOX, { race }).scene, 'clue').times).toEqual([]);
  });

  it('ignores junk and unknown teams', () => {
    const s = play(reading(), { type: 'OPEN_BUZZERS' });
    for (const junk of [null, 'buzz', 42, {}, { type: 'buzz' }, { type: 'buzz', teamId: 'Z', turn: turn(s) }, { type: 'nope', teamId: 'A' }]) {
      expect(handlePhoneMessage(s, EMPTY_INBOX, junk)).toEqual(NONE);
    }
  });
});

describe('typing an answer on a phone', () => {
  it('only the team answering, for this turn, and only the first answer counts', () => {
    let s = play(start(), { type: 'SELECT_CLUE', clueId: 'r0c1q0' }, { type: 'OPEN_BUZZERS' }, { type: 'BUZZ', teamId: 'B' });
    const t = turn(s);
    const send = (msg: object, typed: TypedAnswer | null = null) => handlePhoneMessage(s, EMPTY_INBOX, { type: 'answer', ...msg }, { typed });
    expect(send({ teamId: 'A', turn: t, text: 'Elf', id: '1' })).toEqual(NONE);
    expect(send({ teamId: 'B', turn: 'old', text: 'Elf', id: '2' })).toEqual(NONE);
    expect(send({ teamId: 'B', turn: t, text: '   ', id: '3' })).toEqual(NONE);
    expect(send({ teamId: 'B', turn: t, text: 'Elf' })).toEqual(NONE);
    const ok = send({ teamId: 'B', turn: t, text: '  the   Grinch ', id: '4' });
    expect(ok).toEqual({ kind: 'typed', answer: { turn: t, teamId: 'B', text: 'the Grinch', id: '4' } });
    const typed = (ok as Extract<PhoneAction, { kind: 'typed' }>).answer;
    // No second guesses once the TV has an answer.
    expect(send({ teamId: 'B', turn: t, text: 'Scrooge', id: '5' }, typed)).toEqual(NONE);
    expect(scene(phoneView(s, EMPTY_INBOX, { typed }).scene, 'clue').typed).toEqual({ id: '4', text: 'the Grinch' });
    // After a wrong answer the next team starts with a clean slate.
    s = play(s, { type: 'RULE', correct: false });
    expect(scene(phoneView(s, EMPTY_INBOX, { typed }).scene, 'clue').typed).toBeNull();
  });

  it('works for a Golden Ornament too', () => {
    const s = play(start(), { type: 'SELECT_CLUE', clueId: 'r0c0q3' }, { type: 'SET_WAGER', amount: 300 });
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'answer', teamId: 'A', turn: turn(s), text: 'Rudolph', id: 'g1' })).toMatchObject({
      kind: 'typed',
      answer: { teamId: 'A', text: 'Rudolph' },
    });
  });
});

describe('wagers and Final answers from phones', () => {
  it('a Golden Ornament wager comes from the team that found it, within the limits', () => {
    const s = play(start(), { type: 'SELECT_CLUE', clueId: 'r0c0q3' });
    expect(phoneView(s).scene).toMatchObject({ kind: 'wager', teamId: 'A', min: 1, max: 1000 });
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'wager', teamId: 'B', key: 'r0c0q3', amount: 100 })).toEqual(NONE);
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'wager', teamId: 'A', key: 'r0c0q3', amount: 1001 })).toEqual(NONE);
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'wager', teamId: 'A', key: 'r0c0q3', amount: 2.5 })).toEqual(NONE);
    expect(handlePhoneMessage(s, EMPTY_INBOX, { type: 'wager', teamId: 'A', key: 'r0c0q3', amount: 600 })).toEqual({
      kind: 'event',
      event: { type: 'SET_WAGER', amount: 600 },
    });
  });

  it('Final wagers wait in the inbox until the clue is shown, and only up to the score', () => {
    let s = play(start(), { type: 'ADJUST_SCORE', teamId: 'A', delta: 1000 }, { type: 'ADJUST_SCORE', teamId: 'B', delta: 400 }, { type: 'END_ROUND' }, { type: 'NEXT_ROUND' });
    let inbox = EMPTY_INBOX;
    expect(fromPhone(s, inbox, { type: 'wager', teamId: 'C', key: 'final', amount: 0, id: 'x' }).out).toEqual(NONE);
    expect(fromPhone(s, inbox, { type: 'wager', teamId: 'B', key: 'final', amount: 401, id: 'x' }).out).toEqual(NONE);
    expect(fromPhone(s, inbox, { type: 'wager', teamId: 'B', key: 'final', amount: 100 }).out).toEqual(NONE);
    inbox = fromPhone(s, inbox, { type: 'wager', teamId: 'B', key: 'final', amount: 400, id: 'w1' }).inbox;
    inbox = fromPhone(s, inbox, { type: 'wager', teamId: 'B', key: 'final', amount: 250, id: 'w2' }).inbox;
    expect(inbox.wagers).toEqual({ B: { amount: 250, id: 'w2' } });
    expect(phoneView(s, inbox).scene).toMatchObject({ kind: 'finalWagers', locked: { B: 'w2' }, max: { A: 1000, B: 400 } });

    s = play(s, { type: 'FINAL_SHOW_CLUE' });
    expect(fromPhone(s, inbox, { type: 'wager', teamId: 'A', key: 'final', amount: 5, id: 'late' }).out).toEqual(NONE);
    inbox = fromPhone(s, inbox, { type: 'answer', teamId: 'A', text: '  What   is\nfrankincense? ', id: 'a1' }).inbox;
    expect(inbox.answers).toEqual({ A: { text: 'What is frankincense?', id: 'a1' } });
    expect(phoneView(s, inbox).scene).toMatchObject({ answered: { A: 'a1' }, locked: { B: 'w2' } });
    inbox = fromPhone(s, inbox, { type: 'answer', teamId: 'A', text: '   ', id: 'a2' }).inbox;
    expect(inbox.answers).toEqual({});
    expect(fromPhone(s, inbox, { type: 'answer', teamId: 'C', text: 'sneaky', id: 'a3' }).out).toEqual(NONE);
    expect(fromPhone(s, inbox, { type: 'answer', teamId: 'A', text: 'x'.repeat(500), id: 'a4' }).inbox.answers.A.text).toHaveLength(120);

    s = play(s, { type: 'FINAL_START_REVEAL' });
    expect(fromPhone(s, inbox, { type: 'answer', teamId: 'A', text: 'too late', id: 'a5' }).out).toEqual(NONE);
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

describe('teamsStillWagering', () => {
  it('names only teams with a phone that have not locked in', () => {
    const inbox = { wagers: { A: { amount: 5, id: 'w1' } }, answers: {} };
    expect(teamsStillWagering(['A', 'B', 'C'], inbox, { A: 1, B: 2 })).toEqual(['B']);
    expect(teamsStillWagering(['A', 'B', 'C'], inbox, {})).toEqual([]);
  });
});
