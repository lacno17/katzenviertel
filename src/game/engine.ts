import {
  ALL_POS, BUILDINGS, BUILDING_TYPES, CAT_IDS, EVENTS, EVENT_IDS, SIZE, UPGRADES, UPGRADE_IDS,
  adjacent, inBounds, same, targetForDay,
  type BuildingType, type CatId, type Choice, type EventId, type Pos, type Tier, type UpgradeId,
} from './data';
import { nextRandom, pick, randInt, shuffle } from './rng';
import { buildingAt, has, scoreBoard, tagsOf, terrainAt, type ScoreResult } from './scoring';
import type { CatState, GameState } from './state';

export const COST_FLOOR = 2;
export const START_LECKERLI = 8;
export const BASE_INCOME = 6;
export const START_HEARTS = 2;
export const REROLL_COST = 2;
export const SKIP_BONUS = 2;
export const PERFECT_BONUS = 2;

export const clone = <T>(v: T): T => structuredClone(v);

export const catAt = (s: GameState, p: Pos): CatId | null => CAT_IDS.find((c) => same(s.cats[c], p)) ?? null;
export const isFree = (s: GameState, p: Pos) => inBounds(p) && !terrainAt(s, p) && !buildingAt(s, p);
export const freeTiles = (s: GameState) => ALL_POS.filter((p) => isFree(s, p));

export function newRun(seed: number, runId = `run-${seed >>> 0}`): GameState {
  const s: GameState = {
    version: 1, seed: seed >>> 0, runId, rng: seed >>> 0, day: 1, phase: 'event',
    leckerli: START_LECKERLI, hearts: START_HEARTS,
    terrain: { sonnenfenster: { x: 0, y: 0 }, hofbaum: { x: 1, y: 1 } },
    buildings: [], nextId: 1,
    cats: {} as Record<CatId, CatState>,
    jetteAxis: 'row', jetteLastMoveDay: -10,
    shop: [], rerolls: 0,
    event: { id: 'sonnenstrahl', choice: null, row: 0, zone: { x: 0, y: 0 } },
    usedEvents: [], mimiShield: false, golden: [], freeKartons: 0, rabattUsed: false,
    undoLeft: 1, undo: null, upgrades: [], draft: [], pity: 0, pendingBonus: 0, lastIncome: 0,
    history: [], endless: false, won: false,
  };
  s.terrain.sonnenfenster = { x: randInt(s, SIZE), y: 0 };
  s.terrain.hofbaum = { x: 1 + randInt(s, 4), y: 1 + randInt(s, 4) };
  const spots = shuffle(s, freeTiles(s));
  CAT_IDS.forEach((c, i) => { s.cats[c] = { ...spots[i], moves: 1, actives: 1 }; });
  startDay(s);
  return s;
}

export function movesFor(s: GameState, c: CatId): number {
  if (c === 'mimi' && has(s, 'schatzkarte')) return 2;
  if (c === 'jette' && has(s, 'doppel') && s.day - s.jetteLastMoveDay < 2) return 0;
  return 1;
}

export function morningIncome(s: GameState): number {
  let income = BASE_INCOME + s.buildings.reduce((a, b) => a + BUILDINGS[b.type].income, 0);
  if (has(s, 'portion') && s.buildings.some((b) => tagsOf(s, b.type).includes('Futter'))) income += 1;
  return income;
}

export function drawEvent(s: GameState): EventId {
  const eligible = EVENT_IDS.filter((e) => e !== 'vollmond' || s.day >= 4);
  let pool = eligible.filter((e) => !s.usedEvents.includes(e));
  if (pool.length === 0) {
    s.usedEvents = [];
    pool = eligible.filter((e) => e !== s.event.id);
  }
  const id = pick(s, pool);
  s.usedEvents.push(id);
  return id;
}

function startDay(s: GameState) {
  if (s.day > 1) {
    s.lastIncome = morningIncome(s) + s.pendingBonus;
    s.leckerli += s.lastIncome;
    s.pendingBonus = 0;
  }
  for (const c of CAT_IDS) { s.cats[c].moves = movesFor(s, c); s.cats[c].actives = 1; }
  s.shop = shuffle(s, BUILDING_TYPES).slice(0, 3);
  s.rerolls = 0;
  s.mimiShield = false;
  s.golden = [];
  s.freeKartons = 0;
  s.rabattUsed = false;
  s.undoLeft = 1;
  s.undo = null;
  s.draft = [];
  const id = drawEvent(s);
  s.event = { id, choice: null, row: randInt(s, SIZE), zone: { x: randInt(s, SIZE - 1), y: randInt(s, SIZE - 1) } };
  s.phase = 'event';
}

export const canChooseEvent = (s: GameState, c: Choice) =>
  s.phase === 'event' && (c === 'A' || s.leckerli >= EVENTS[s.event.id].bCost);

export function chooseEvent(prev: GameState, c: Choice): GameState {
  if (!canChooseEvent(prev, c)) return prev;
  const s = clone(prev);
  const id = s.event.id;
  s.event.choice = c;
  s.phase = 'day';
  if (c === 'B') s.leckerli -= EVENTS[id].bCost;
  switch (id) {
    case 'sonnenstrahl': s.leckerli = c === 'A' ? Math.max(0, s.leckerli - 2) : s.leckerli + 4; break;
    case 'paket': if (c === 'A') s.freeKartons = Math.min(2, freeTiles(s).length); else s.leckerli += 4; break;
    case 'besuch': if (c === 'A') s.leckerli += 2; else s.shop = s.shop.slice(0, 2); break;
    case 'fischmarkt':
      if (c === 'A') s.leckerli += Math.min(3, s.buildings.filter((b) => tagsOf(s, b.type).includes('Futter')).length);
      else s.leckerli += 3;
      break;
    case 'staubsauger': if (c === 'A') s.leckerli += 5; else s.cats.jette.actives = 0; break;
    case 'vollmond': if (c === 'B') for (const cat of CAT_IDS) s.cats[cat].actives = 2; break;
    default: break;
  }
  return s;
}

export function buildCost(s: GameState, type: BuildingType, p?: Pos): { cost: number; discounted: boolean } {
  const base = Math.max(COST_FLOOR, BUILDINGS[type].cost);
  if (p && has(s, 'rabatt') && !s.rabattUsed && base > COST_FLOOR && CAT_IDS.some((c) => adjacent(s.cats[c], p))) {
    return { cost: Math.max(COST_FLOOR, base - 1), discounted: true };
  }
  return { cost: base, discounted: false };
}

function begin(prev: GameState): GameState {
  const s = clone(prev);
  s.undo = prev.undoLeft > 0 ? { ...clone(prev), undo: null } : null;
  return s;
}

function addBuilding(s: GameState, type: BuildingType, p: Pos) {
  s.buildings.push({ id: s.nextId++, type, x: p.x, y: p.y });
}

export type Action =
  | { kind: 'build'; slot: number; pos: Pos }
  | { kind: 'freeKarton'; pos: Pos }
  | { kind: 'move'; cat: CatId; pos: Pos }
  | { kind: 'mimi'; pos: Pos; option: Choice }
  | { kind: 'waldi'; pos: Pos }
  | { kind: 'jette'; a: Pos; b: Pos };

export function canApply(s: GameState, a: Action): boolean {
  if (s.phase !== 'day') return false;
  switch (a.kind) {
    case 'build': {
      const t = s.shop[a.slot];
      return !!t && isFree(s, a.pos) && s.leckerli >= buildCost(s, t, a.pos).cost;
    }
    case 'freeKarton': return s.freeKartons > 0 && isFree(s, a.pos);
    case 'move': return s.cats[a.cat].moves > 0 && inBounds(a.pos) && !catAt(s, a.pos);
    case 'mimi': {
      const occ = catAt(s, a.pos);
      return s.cats.mimi.actives > 0 && isFree(s, a.pos) && (occ === null || occ === 'mimi');
    }
    case 'waldi': { const b = buildingAt(s, a.pos); return s.cats.waldi.actives > 0 && !!b && !s.golden.includes(b.id); }
    case 'jette': return s.cats.jette.actives > 0 && !same(a.a, a.b) && !!buildingAt(s, a.a) && !!buildingAt(s, a.b);
  }
}

export function applyAction(prev: GameState, a: Action): GameState {
  if (!canApply(prev, a)) return prev;
  const s = begin(prev);
  switch (a.kind) {
    case 'build': {
      const t = s.shop[a.slot];
      const { cost, discounted } = buildCost(s, t, a.pos);
      s.leckerli -= cost;
      if (discounted) s.rabattUsed = true;
      addBuilding(s, t, a.pos);
      s.shop[a.slot] = pick(s, BUILDING_TYPES.filter((x) => !s.shop.includes(x)));
      break;
    }
    case 'freeKarton':
      s.freeKartons--;
      addBuilding(s, 'kartonburg', a.pos);
      break;
    case 'move': {
      const c = s.cats[a.cat];
      c.x = a.pos.x; c.y = a.pos.y; c.moves--;
      if (a.cat === 'jette') s.jetteLastMoveDay = s.day;
      break;
    }
    case 'mimi': {
      const c = s.cats.mimi;
      c.x = a.pos.x; c.y = a.pos.y; c.actives--;
      s.mimiShield = true;
      if (a.option === 'A') s.leckerli += has(s, 'schatzkarte') ? 5 : 3;
      else addBuilding(s, 'kartonburg', a.pos);
      break;
    }
    case 'waldi':
      s.cats.waldi.actives--;
      s.golden.push(buildingAt(s, a.pos)!.id);
      s.leckerli += 2;
      break;
    case 'jette': {
      s.cats.jette.actives--;
      const x = buildingAt(s, a.a)!, y = buildingAt(s, a.b)!;
      [x.x, y.x] = [y.x, x.x];
      [x.y, y.y] = [y.y, x.y];
      break;
    }
  }
  s.freeKartons = Math.min(s.freeKartons, freeTiles(s).length);
  return s;
}

export function canUseActive(s: GameState, c: CatId): boolean {
  if (s.phase !== 'day' || s.cats[c].actives <= 0) return false;
  if (c === 'waldi') return s.buildings.some((b) => !s.golden.includes(b.id));
  if (c === 'jette') return s.buildings.length >= 2;
  return true;
}

export function canAfford(s: GameState, type: BuildingType): boolean {
  const cost = buildCost(s, type).cost;
  const rabatt = has(s, 'rabatt') && !s.rabattUsed && cost > COST_FLOOR ? 1 : 0;
  return s.leckerli >= cost - rabatt;
}

export function autoPlaceKartons(prev: GameState): GameState {
  if (prev.phase !== 'day' || prev.freeKartons <= 0) return prev;
  const s = begin(prev);
  placeRemainingKartons(s);
  return s;
}

function placeRemainingKartons(s: GameState) {
  while (s.freeKartons > 0) {
    const tiles = freeTiles(s);
    if (!tiles.length) { s.freeKartons = 0; break; }
    let best = tiles[0], bestSp = -1;
    for (const t of tiles) {
      s.buildings.push({ id: -1, type: 'kartonburg', x: t.x, y: t.y });
      const sp = scoreBoard(s).finalSp;
      s.buildings.pop();
      if (sp > bestSp) { bestSp = sp; best = t; }
    }
    addBuilding(s, 'kartonburg', best);
    s.freeKartons--;
  }
}

export const rerollCost = (s: GameState) => (s.rerolls === 0 ? 0 : REROLL_COST);

export function reroll(prev: GameState): GameState {
  if (prev.phase !== 'day') return prev;
  const cost = rerollCost(prev);
  if (prev.leckerli < cost) return prev;
  const s = clone(prev);
  s.leckerli -= cost;
  s.rerolls++;
  s.shop = shuffle(s, BUILDING_TYPES).slice(0, prev.shop.length);
  s.undo = null;
  return s;
}

export const canUndo = (s: GameState) => s.phase === 'day' && s.undoLeft > 0 && s.undo !== null;

export function undo(prev: GameState): GameState {
  if (!canUndo(prev)) return prev;
  const s = clone(prev.undo!);
  s.undo = null;
  s.undoLeft = prev.undoLeft - 1;
  s.jetteAxis = prev.jetteAxis;
  return s;
}

export function toggleJetteAxis(prev: GameState): GameState {
  if (prev.phase !== 'day' || has(prev, 'doppel')) return prev;
  return { ...prev, jetteAxis: prev.jetteAxis === 'row' ? 'col' : 'row' };
}

export const isPerfect = (sp: number, target: number) => sp * 10 >= target * 13;

/** Live preview: the same scoring function the evening cascade uses. */
export function livePreview(s: GameState, action?: Action | null): ScoreResult {
  return scoreBoard(action ? applyAction(s, action) : s);
}

export function eveningScore(s: GameState): ScoreResult {
  return scoreBoard(s);
}

export function endDay(prev: GameState): GameState {
  if (prev.phase !== 'day') return prev;
  const s = clone(prev);
  s.undo = null;
  s.freeKartons = 0;
  const r = eveningScore(s);
  const target = targetForDay(s.day);
  const hit = r.finalSp >= target;
  const perfect = isPerfect(r.finalSp, target);
  if (!hit) s.hearts--;
  if (perfect) s.pendingBonus = PERFECT_BONUS;
  s.history.push({ day: s.day, sp: r.finalSp, target, ruhe: r.ruhe, perfect, hit });
  s.phase = 'evening';
  return s;
}

export function rarityWeights(day: number): Record<Tier, number> {
  if (day <= 2) return { common: 70, uncommon: 25, rare: 5 };
  if (day <= 4) return { common: 55, uncommon: 33, rare: 12 };
  return { common: 40, uncommon: 40, rare: 20 };
}

export const draftPool = (s: GameState) => UPGRADE_IDS.filter((u) => !s.upgrades.includes(u));

export function generateDraft(s: GameState): UpgradeId[] {
  const weights = rarityWeights(s.day);
  const pool = draftPool(s);
  const offer: UpgradeId[] = [];
  const pity = s.pity >= 2;
  const avail = (t: Tier) => pool.filter((u) => UPGRADES[u].tier === t && !offer.includes(u));
  const hasRare = () => offer.some((u) => UPGRADES[u].tier === 'rare');
  const roll = (tiers: Tier[]): Tier | null => {
    const ok = tiers.filter((t) => avail(t).length > 0 && !(t === 'rare' && hasRare()));
    if (!ok.length) return null;
    let r = nextRandom(s) * ok.reduce((a, t) => a + weights[t], 0);
    for (const t of ok) { r -= weights[t]; if (r < 0) return t; }
    return ok[ok.length - 1];
  };
  for (let i = 0; i < 3; i++) {
    const tier = (i === 0 && pity ? roll(['uncommon', 'rare']) : null) ?? roll(['common', 'uncommon', 'rare']);
    if (!tier) break;
    offer.push(pick(s, avail(tier)));
  }
  s.pity = offer.some((u) => UPGRADES[u].tier !== 'common') ? 0 : s.pity + 1;
  return shuffle(s, offer);
}

function nextDay(s: GameState) {
  s.day++;
  startDay(s);
}

function openDraftOrAdvance(s: GameState) {
  if (draftPool(s).length === 0) { nextDay(s); return; }
  s.draft = generateDraft(s);
  s.phase = 'draft';
}

export function continueFromEvening(prev: GameState): GameState {
  if (prev.phase !== 'evening') return prev;
  const s = clone(prev);
  if (s.hearts <= 0) { s.phase = 'gameover'; return s; }
  if (s.day === 7 && !s.endless) { s.won = true; s.phase = 'victory'; return s; }
  openDraftOrAdvance(s);
  return s;
}

export function startEndless(prev: GameState): GameState {
  if (prev.phase !== 'victory') return prev;
  const s = clone(prev);
  s.endless = true;
  openDraftOrAdvance(s);
  return s;
}

export function pickUpgrade(prev: GameState, id: UpgradeId | null): GameState {
  if (prev.phase !== 'draft') return prev;
  if (id !== null && !prev.draft.includes(id)) return prev;
  const s = clone(prev);
  if (id) s.upgrades.push(id); else s.leckerli += SKIP_BONUS;
  nextDay(s);
  return s;
}

export const sevenDayScore = (s: GameState) => s.history.filter((h) => h.day <= 7).reduce((a, h) => a + h.sp, 0);
export const totalScore = (s: GameState) => s.history.reduce((a, h) => a + h.sp, 0);
