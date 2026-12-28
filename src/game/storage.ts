import { BUILDING_TYPES, CAT_IDS, EVENT_IDS, SIZE, UPGRADE_IDS, key, type Pos } from './data';
import { sevenDayScore } from './engine';
import type { GameState, Phase } from './state';

export interface KeyValueStore { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

export const RUN_KEY = 'katzenviertel.run.v1';
export const SCORES_KEY = 'katzenviertel.highscores.v1';
export const SETTINGS_KEY = 'katzenviertel.settings.v1';

export interface RunEntry { id: string; seed: number; sevenDay: number; day: number; won: boolean; endlessDay: number; at: number }
export interface Highscores { best7: number; highestEndless: number; wins: number; wonIds: string[]; runs: RunEntry[] }
export interface Settings { muted: boolean; reducedMotion: boolean | null }

export const emptyScores = (): Highscores => ({ best7: 0, highestEndless: 0, wins: 0, wonIds: [], runs: [] });

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isInt = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): v is number => isNum(v) && Number.isInteger(v) && v >= min && v <= max;
const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isStr = (v: unknown): v is string => typeof v === 'string';
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => isStr(v) && (list as readonly string[]).includes(v);
const isPos = (v: unknown): v is Pos => isObj(v) && isInt(v.x, 0, SIZE - 1) && isInt(v.y, 0, SIZE - 1);
const arrOf = <T>(v: unknown, f: (x: unknown) => x is T): v is T[] => Array.isArray(v) && v.every(f);
const unique = (a: unknown[]) => new Set(a).size === a.length;

const PHASES: Phase[] = ['event', 'day', 'evening', 'draft', 'victory', 'gameover'];
const isBuildingType = (v: unknown) => oneOf(BUILDING_TYPES, v);
const isUpgrade = (v: unknown) => oneOf(UPGRADE_IDS, v);
const isEventId = (v: unknown) => oneOf(EVENT_IDS, v);

function validRun(v: unknown, nested = false): v is GameState {
  if (!isObj(v) || v.version !== 1) return false;
  if (!isInt(v.seed) || !isInt(v.rng) || !isStr(v.runId) || !v.runId) return false;
  if (!isInt(v.day, 1) || !oneOf(PHASES, v.phase)) return false;
  if (!isInt(v.leckerli) || !isInt(v.hearts) || !isInt(v.nextId, 1)) return false;
  if (!isInt(v.rerolls) || !isInt(v.freeKartons, 0, 2) || !isInt(v.undoLeft, 0, 1)) return false;
  if (!isInt(v.pity) || !isInt(v.pendingBonus) || !isInt(v.lastIncome)) return false;
  if (!isInt(v.jetteLastMoveDay, -10)) return false;
  if (v.jetteAxis !== 'row' && v.jetteAxis !== 'col') return false;
  for (const b of ['mimiShield', 'rabattUsed', 'endless', 'won']) if (!isBool(v[b])) return false;

  const t = v.terrain;
  if (!isObj(t) || !isPos(t.sonnenfenster) || !isPos(t.hofbaum)) return false;
  const occupied = new Set([key(t.sonnenfenster), key(t.hofbaum)]);
  if (occupied.size !== 2) return false;

  if (!Array.isArray(v.buildings)) return false;
  const ids = new Set<number>();
  for (const b of v.buildings) {
    if (!isObj(b) || !isPos(b) || !isInt(b.id, 1) || !isBuildingType(b.type)) return false;
    if (ids.has(b.id) || occupied.has(key(b)) || b.id >= v.nextId) return false;
    ids.add(b.id); occupied.add(key(b));
  }

  const cats = v.cats;
  if (!isObj(cats)) return false;
  const catTiles = new Set<number>();
  for (const c of CAT_IDS) {
    const cs = cats[c];
    if (!isObj(cs) || !isPos(cs) || !isInt(cs.moves, 0, 2) || !isInt(cs.actives, 0, 2)) return false;
    catTiles.add(key(cs));
  }
  if (catTiles.size !== CAT_IDS.length) return false;

  if (!arrOf(v.shop, isBuildingType) || v.shop.length < 2 || v.shop.length > 3 || !unique(v.shop)) return false;
  if (!arrOf(v.upgrades, isUpgrade) || !unique(v.upgrades)) return false;
  if (!arrOf(v.draft, isUpgrade) || v.draft.length > 3 || !unique(v.draft)) return false;
  const owned = v.upgrades;
  if (v.draft.some((d) => owned.includes(d))) return false;
  if (v.phase === 'draft' && v.draft.length === 0) return false;
  if (!arrOf(v.golden, (g): g is number => isInt(g, 1) && ids.has(g)) || !unique(v.golden)) return false;
  if (!arrOf(v.usedEvents, isEventId)) return false;

  const e = v.event;
  if (!isObj(e) || !isEventId(e.id) || !isInt(e.row, 0, SIZE - 1) || !isPos(e.zone)) return false;
  if (e.zone.x > SIZE - 2 || e.zone.y > SIZE - 2) return false;
  if (v.phase === 'event' ? e.choice !== null : e.choice !== 'A' && e.choice !== 'B') return false;

  if (!Array.isArray(v.history)) return false;
  for (const h of v.history) {
    if (!isObj(h) || !isInt(h.day, 1) || !isInt(h.sp) || !isInt(h.target, 1) || !isNum(h.ruhe) || !isBool(h.perfect) || !isBool(h.hit)) return false;
  }
  if ((v.phase === 'evening' || v.phase === 'victory' || v.phase === 'gameover' || v.phase === 'draft') && v.history.length === 0) return false;

  if (v.undo !== null) {
    if (nested || !validRun(v.undo, true) || v.undo.phase !== 'day' || v.undo.day !== v.day) return false;
  }
  return true;
}

function readJson(store: KeyValueStore, k: string): unknown {
  try { const raw = store.getItem(k); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function writeJson(store: KeyValueStore, k: string, v: unknown) {
  try { store.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ }
}

export const serializeRun = (s: GameState) => JSON.stringify(s);

export function deserializeRun(raw: string | null): GameState | null {
  if (!raw) return null;
  try {
    const s: unknown = JSON.parse(raw);
    return validRun(s) ? s : null;
  } catch { return null; }
}

export function saveRun(store: KeyValueStore, s: GameState) {
  try { store.setItem(RUN_KEY, serializeRun(s)); } catch { /* ignore */ }
}
export function loadRun(store: KeyValueStore): GameState | null {
  let raw: string | null;
  try { raw = store.getItem(RUN_KEY); } catch { return null; }
  if (raw === null) return null;
  const run = deserializeRun(raw);
  if (!run) clearRun(store);
  return run;
}
export function clearRun(store: KeyValueStore) {
  try { store.removeItem(RUN_KEY); } catch { /* ignore */ }
}

const nonNeg = (v: unknown) => (isNum(v) && v >= 0 ? v : 0);

function validEntry(r: unknown): r is RunEntry {
  return isObj(r) && isStr(r.id) && isNum(r.seed) && isNum(r.sevenDay) && isNum(r.day) && isBool(r.won) && isNum(r.endlessDay) && isNum(r.at);
}

export function normalizeScores(h: unknown): Highscores {
  if (!isObj(h)) return emptyScores();
  const wonIds = Array.isArray(h.wonIds) ? [...new Set(h.wonIds.filter(isStr))] : [];
  return {
    best7: nonNeg(h.best7),
    highestEndless: nonNeg(h.highestEndless),
    wins: Math.max(nonNeg(h.wins), wonIds.length),
    wonIds,
    runs: Array.isArray(h.runs) ? h.runs.filter(validEntry).slice(0, 10) : [],
  };
}

export const loadScores = (store: KeyValueStore): Highscores => normalizeScores(readJson(store, SCORES_KEY));

/** Idempotent per run id, so re-recording the same run never double-counts wins. */
export function recordRun(input: Highscores, s: GameState, id: string, at: number): Highscores {
  const h = normalizeScores(input);
  const last = s.history[s.history.length - 1];
  if (!last) return h;
  const prev = h.runs.find((r) => r.id === id);
  const entry: RunEntry = {
    id, seed: s.seed, sevenDay: sevenDayScore(s), day: last.day, won: s.won,
    endlessDay: s.endless && last.day > 7 ? last.day : 0, at: prev?.at ?? at,
  };
  const runs = [entry, ...h.runs.filter((r) => r.id !== id)].sort((a, b) => b.sevenDay - a.sevenDay || b.day - a.day).slice(0, 10);
  const newWin = entry.won && !h.wonIds.includes(id);
  return {
    best7: Math.max(h.best7, entry.sevenDay),
    highestEndless: Math.max(h.highestEndless, entry.endlessDay),
    wins: h.wins + (newWin ? 1 : 0),
    wonIds: newWin ? [...h.wonIds, id] : h.wonIds,
    runs,
  };
}

export const saveScores = (store: KeyValueStore, h: Highscores) => writeJson(store, SCORES_KEY, h);

export function loadSettings(store: KeyValueStore): Settings {
  const s = readJson(store, SETTINGS_KEY);
  if (!isObj(s)) return { muted: false, reducedMotion: null };
  return { muted: isBool(s.muted) ? s.muted : false, reducedMotion: isBool(s.reducedMotion) ? s.reducedMotion : null };
}
export const saveSettings = (store: KeyValueStore, s: Settings) => writeJson(store, SETTINGS_KEY, s);
