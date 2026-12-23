// The list of ready-made boards shown on the setup screen.

import { PRACTICE_BOARD } from '../practiceBoard';
import * as family from './family';
import * as kids from './kids';
import type { PoolCategory, PoolFinal, ReadyBoard } from './pool';

const PRACTICE_KINDS: Record<string, string> = {
  'p-movies': 'movies',
  'p-songs': 'songs',
  'p-world': 'world',
  'p-santa': 'santa',
  'p-eats': 'food',
  'p-winter': 'winter',
};

// The original practice board joins the pool as "Christmas Classics".
const classics: PoolCategory[] = PRACTICE_BOARD.rounds[0].categories.map((c) => ({
  id: c.id,
  title: c.title,
  kind: PRACTICE_KINDS[c.id] ?? c.id,
  clues: c.clues.map(({ clue, response, alternates, funFact }) => ({ clue, response, alternates, funFact })),
  spare: c.spare,
}));
const classicsFinal: PoolFinal = { id: 'p-final', ...PRACTICE_BOARD.final };
const classicsTiebreaker: PoolFinal = { id: 'p-tie', ...PRACTICE_BOARD.tiebreaker! };

export const READY_BOARDS: ReadyBoard[] = [
  {
    key: 'classics',
    title: 'Christmas Classics',
    level: 'family',
    blurb: 'The famous movies, songs and stories. A gentle place to start.',
    categories: classics,
    final: classicsFinal,
    tiebreaker: classicsTiebreaker,
  },
  {
    key: 'deck-the-halls',
    title: 'Deck the Halls',
    level: 'family',
    blurb: 'Cartoons, carols, decorations, numbers, reindeer and words.',
    categories: family.DECK_THE_HALLS,
    final: family.DECK_THE_HALLS_FINAL,
    tiebreaker: family.DECK_THE_HALLS_TIEBREAKER,
  },
  {
    key: 'winter-wonderland',
    title: 'Winter Wonderland',
    level: 'family',
    blurb: 'Polar animals, winter sports, treats, films, grumps and gifts.',
    categories: family.WINTER_WONDERLAND,
    final: family.WINTER_WONDERLAND_FINAL,
    tiebreaker: family.WINTER_WONDERLAND_TIEBREAKER,
  },
  {
    key: 'home-for-the-holidays',
    title: 'Home for the Holidays',
    level: 'family',
    blurb: 'Pop hits, stories, history, traditions and Santa’s many names.',
    categories: family.HOME_FOR_THE_HOLIDAYS,
    final: family.HOME_FOR_THE_HOLIDAYS_FINAL,
    tiebreaker: family.HOME_FOR_THE_HOLIDAYS_TIEBREAKER,
  },
  {
    key: 'sleigh-ride',
    title: 'Sleigh Ride',
    level: 'kids',
    blurb: 'Santa, snowy animals, colors, movies, rhymes and sweets.',
    categories: kids.SLEIGH_RIDE,
    final: kids.SLEIGH_RIDE_FINAL,
    tiebreaker: kids.SLEIGH_RIDE_TIEBREAKER,
  },
  {
    key: 'north-pole-express',
    title: 'North Pole Express',
    level: 'kids',
    blurb: 'Sing-alongs, counting, weather, toys, riddles and animals.',
    categories: kids.NORTH_POLE_EXPRESS,
    final: kids.NORTH_POLE_EXPRESS_FINAL,
    tiebreaker: kids.NORTH_POLE_EXPRESS_TIEBREAKER,
  },
];

export { boardPlayed, mergePlayed, mixBoard, playedFrom, readyBoard, type Level, type Played } from './pool';
