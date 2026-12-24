// Everything is saved in this browser's local storage, so a refresh (or a
// crashed tab) picks up exactly where you left off.

import type { GenOptions } from './ai/prompts';
import { DEFAULT_GEN_OPTIONS } from './ai/prompts';
import { applyRoundValues, validateBoard } from './engine/board';
import type { Board, GameConfig, GameEvent, Team } from './engine/types';
import type { Played } from './boards';
import { makeRoomCode, normalizeCode, type PhoneInbox } from './phones/protocol';

const KEYS = {
  apiKey: 'yuletide.apiKey',
  model: 'yuletide.model',
  game: 'yuletide.game',
  board: 'yuletide.board',
  setup: 'yuletide.setup',
  prefs: 'yuletide.prefs',
  room: 'yuletide.room',
  played: 'yuletide.played',
};

export interface SavedGame {
  board: Board;
  config: GameConfig;
  events: GameEvent[];
  /** Final wagers and answers sent from phones, waiting for the reveal. */
  inbox?: PhoneInbox;
}

export interface SetupPrefs {
  teams: Team[];
  buzzSeconds: number;
  finalSeconds: number;
  gen: GenOptions;
}

export interface Prefs {
  sound: boolean;
  autoRead: boolean;
  volume: number;
  /** Go full screen when the game starts or resumes. */
  fullscreen: boolean;
  /** Players can buzz in (and play the Final) from their phones. */
  phones: boolean;
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn('Could not save to local storage', err);
    return false;
  }
}

export const storage = {
  apiKey: () => {
    try {
      return localStorage.getItem(KEYS.apiKey) ?? '';
    } catch {
      return '';
    }
  },
  setApiKey: (key: string) => write(KEYS.apiKey, key || null),
  model: () => {
    try {
      return localStorage.getItem(KEYS.model) ?? '';
    } catch {
      return '';
    }
  },
  setModel: (model: string) => write(KEYS.model, model || null),

  game: (): SavedGame | null => {
    const g = read<SavedGame>(KEYS.game);
    if (!g) return null;
    try {
      return { ...g, board: validateBoard(g.board) };
    } catch {
      return null;
    }
  },
  setGame: (game: SavedGame | null) => write(KEYS.game, game),

  board: (): Board | null => {
    const b = read<unknown>(KEYS.board);
    if (!b) return null;
    try {
      // A game in progress keeps its values; a board waiting to be played gets today's.
      return applyRoundValues(validateBoard(b));
    } catch {
      return null;
    }
  },
  setBoard: (board: Board | null) => write(KEYS.board, board),

  setup: (): SetupPrefs | null => {
    const s = read<SetupPrefs>(KEYS.setup);
    return s ? { ...s, gen: { ...DEFAULT_GEN_OPTIONS, ...s.gen } } : null;
  },
  setSetup: (s: SetupPrefs) => write(KEYS.setup, s),

  /** Ready-made categories and Finals already played in this browser. */
  played: (): Played => {
    const p = read<Partial<Played>>(KEYS.played);
    return {
      categories: Array.isArray(p?.categories) ? p.categories.filter((x) => typeof x === 'string') : [],
      finals: Array.isArray(p?.finals) ? p.finals.filter((x) => typeof x === 'string') : [],
    };
  },
  setPlayed: (p: Played) => write(KEYS.played, p),

  prefs: (): Prefs => {
    const p = { sound: true, autoRead: false, volume: 0.8, fullscreen: true, phones: true, ...read<Partial<Prefs>>(KEYS.prefs) };
    if (typeof p.fullscreen !== 'boolean') p.fullscreen = true;
    if (typeof p.phones !== 'boolean') p.phones = true;
    if (typeof p.volume !== 'number' || !(p.volume >= 0 && p.volume <= 1)) p.volume = 0.8;
    return p;
  },
  setPrefs: (p: Prefs) => write(KEYS.prefs, p),

  /** This TV's room code for phones. It stays the same from game to game. */
  roomCode: (): string => {
    try {
      const saved = normalizeCode(localStorage.getItem(KEYS.room) ?? '');
      if (saved.length === 4) return saved;
      const code = makeRoomCode();
      localStorage.setItem(KEYS.room, code);
      return code;
    } catch {
      return makeRoomCode();
    }
  },
};

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readBoardFile(file: File): Promise<Board> {
  const text = await file.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('That file is not a board file (not valid JSON).');
  }
  return applyRoundValues(validateBoard(data));
}
