import {
  BUILDINGS, CAT_IDS, SIZE, adjacent, key, neighbors, same,
  type BuildingType, type EventId, type Choice, type Pos, type Tag, type Terrain, type UpgradeId,
} from './data';
import type { Building, GameState } from './state';

export const NEIGHBOR_CAP = 3;
export const BUILDING_MULT_CAP = 2;

export interface Link { from: Pos; to: Pos; kind: 'pos' | 'neg'; label: string; amount: number }

export interface BuildingScore {
  id: number;
  type: BuildingType;
  pos: Pos;
  base: number;
  adjPos: number;
  adjNeg: number;
  mult: number;
  jetteBonus: number;
  sp: number;
  blocked: boolean;
  parts: { label: string; amount: number }[];
  baseParts: { label: string; amount: number }[];
  multParts: { label: string; amount: number }[];
  ruhe: number;
}

export interface RuheInfo { label: string; amount: number }

export interface ScoreResult {
  buildings: BuildingScore[];
  links: Link[];
  conflict: number[];
  eventInstantSp: number;
  sparbuchBonus: number;
  konzertBonus: number;
  subtotal: number;
  ruhe: number;
  ruheParts: RuheInfo[];
  ruheMultiplier: number;
  ruheLabel: 'Tiefenentspannt' | 'Gemütlich' | 'Unruhig';
  threshold: number;
  finalSp: number;
}

export const has = (s: Pick<GameState, 'upgrades'>, u: UpgradeId) => s.upgrades.includes(u);
export const isEvent = (s: Pick<GameState, 'event'>, id: EventId, c: Choice) => s.event.id === id && s.event.choice === c;

export function tagsOf(s: Pick<GameState, 'upgrades'>, t: BuildingType): Tag[] {
  const tags = BUILDINGS[t].tags;
  return t === 'kartonburg' && has(s, 'architektin') ? [...tags, 'Ruhe'] : tags;
}

export function terrainAt(s: Pick<GameState, 'terrain'>, p: Pos): Terrain | null {
  if (same(s.terrain.sonnenfenster, p)) return 'sonnenfenster';
  if (same(s.terrain.hofbaum, p)) return 'hofbaum';
  return null;
}

export const buildingAt = (s: Pick<GameState, 'buildings'>, p: Pos) => s.buildings.find((b) => same(b, p));

export const inZone = (zone: Pos, p: Pos) => p.x >= zone.x && p.x <= zone.x + 1 && p.y >= zone.y && p.y <= zone.y + 1;

export function ruheMultiplier(ruhe: number, threshold = 75): number {
  if (ruhe >= threshold) return 1.5;
  if (ruhe >= 40) return 1;
  return 0.75;
}

export function catsConnected(s: Pick<GameState, 'cats'>): boolean {
  const ps = CAT_IDS.map((c) => s.cats[c]);
  return ps.every((p, i) => ps.some((q, j) => i !== j && adjacent(p, q)));
}

function pairPenalty(s: GameState, a: Building, b: Building): number {
  const bt = tagsOf(s, b.type);
  switch (a.type) {
    case 'sonnenplatz': return b.type === 'fischbude' || b.type === 'katzenminze' ? 8 : 0;
    case 'kratzbaum': return b.type === 'katzenminze' ? 5 : 0;
    case 'fischbude': return b.type === 'sonnenplatz' || b.type === 'kuschelhoehle' ? 10 : 0;
    case 'kuschelhoehle': return bt.includes('Aktion') ? 6 : 0;
    case 'katzenminze': return b.type === 'sonnenplatz' ? 8 : 0;
    default: return 0;
  }
}

const ruheFutterPair = (s: GameState, a: Building, b: Building) => {
  const ta = tagsOf(s, a.type), tb = tagsOf(s, b.type);
  return (ta.includes('Ruhe') && tb.includes('Futter')) || (ta.includes('Futter') && tb.includes('Ruhe'));
};

export function inJetteLine(s: GameState, p: Pos): boolean {
  const j = s.cats.jette;
  if (has(s, 'doppel')) return p.y === j.y || p.x === j.x;
  return s.jetteAxis === 'row' ? p.y === j.y : p.x === j.x;
}

/** The one and only scoring function. Live preview and evening cascade both call this. */
export function scoreBoard(s: GameState): ScoreResult {
  const grid = new Map<number, Building>(s.buildings.map((b) => [key(b), b]));
  const { mimi, waldi } = s.cats;
  const links: Link[] = [];
  const conflict = new Set<number>();
  const shielded = (p: Pos) => s.mimiShield && adjacent(mimi, p);
  const mimiTypes = new Set(neighbors(mimi).map((p) => grid.get(key(p))?.type).filter(Boolean));
  const mimiBonus = Math.min(3, mimiTypes.size);
  const sorted = [...s.buildings].sort((a, b) => key(a) - key(b));

  let buildingRuhe = 0;
  const scores: BuildingScore[] = sorted.map((b) => {
    const def = BUILDINGS[b.type];
    const tags = tagsOf(s, b.type);
    const pos = { x: b.x, y: b.y };
    const npos = neighbors(b);
    const ns = npos.map((p) => grid.get(key(p))).filter((n): n is Building => !!n);
    const parts: { label: string; amount: number }[] = [];

    let base = def.baseSp;
    let ruhe = def.baseRuhe;
    const baseParts: { label: string; amount: number }[] = [];
    const addBase = (label: string, amount: number) => { base += amount; baseParts.push({ label, amount }); };
    if (b.type === 'katzenminze' && has(s, 'zoomie')) ruhe = -2;
    if (has(s, 'goldene') && (b.type === 'sonnenplatz' || b.type === 'fensterbank')) { addBase('Morgenstunde', 3); ruhe += 3; }
    if (isEvent(s, 'sommerregen', 'A') && tags.includes('Ruhe')) { addBase('Regen', 5); ruhe += 5; }
    if (isEvent(s, 'sommerregen', 'B')) addBase('Regendach', 2);
    if (isEvent(s, 'tauben', 'A') && tags.includes('Aussicht')) addBase('Tauben', 6);
    buildingRuhe += ruhe;

    const blocked = isEvent(s, 'staubsauger', 'A') && inZone(s.event.zone, b);
    const noSynergy = isEvent(s, 'tauben', 'B') && tags.includes('Aussicht');

    let adjPos = 0;
    let adjNeg = 0;
    const plus = (label: string, amount: number, from?: Pos) => {
      adjPos += amount;
      parts.push({ label, amount });
      if (from && !blocked) links.push({ from: { x: from.x, y: from.y }, to: pos, kind: 'pos', label, amount });
    };
    const rule = (label: string, amount: number, sources: Pos[]) => {
      for (const src of sources.slice(0, NEIGHBOR_CAP)) plus(label, amount, src);
    };
    const where = (f: (n: Building) => boolean) => ns.filter(f);
    const is = (...ts: BuildingType[]) => where((n) => ts.includes(n.type));
    const minus = (label: string, amount: number, sources: Pos[]) => {
      if (shielded(b)) return;
      for (const src of sources) {
        adjNeg -= amount;
        parts.push({ label, amount: -amount });
        conflict.add(key(b));
        if (!blocked) links.push({ from: { x: src.x, y: src.y }, to: pos, kind: 'neg', label, amount: -amount });
      }
    };

    if (!noSynergy) {
      switch (b.type) {
        case 'sonnenplatz': {
          const srcs = npos.filter((p) => terrainAt(s, p) !== null || grid.get(key(p))?.type === 'fensterbank');
          rule('Sonnenlage', 5, srcs);
          break;
        }
        case 'fensterbank':
          if (b.x === 0 || b.y === 0 || b.x === SIZE - 1 || b.y === SIZE - 1) plus('Randlage', 4);
          rule('Aussicht', 4, is('sonnenplatz', 'kratzbaum'));
          minus('Fensterbank-Stau', 2, is('fensterbank'));
          break;
        case 'kratzbaum':
          rule('Kratz-Revier', 5, is('fischbude', 'kuschelhoehle'));
          rule('Ausblick', 3, where((n) => tagsOf(s, n.type).includes('Aussicht')));
          rule('Minz-Rausch', 6, is('katzenminze'));
          break;
        case 'fischbude':
          rule('Kundschaft', 4, is('kratzbaum', 'milchbar'));
          break;
        case 'kuschelhoehle':
          if (!ns.some((n) => tagsOf(s, n.type).some((t) => t === 'Aktion' || t === 'Futter'))) plus('Stille Oase', 8);
          break;
        case 'kartonburg':
          rule('Karton-Cluster', 4, is('kartonburg'));
          if (adjacent(mimi, b)) plus('Mimis Karton', 6, mimi);
          break;
        case 'milchbar': {
          const seen = new Set<Tag>();
          for (const n of ns) for (const t of tagsOf(s, n.type)) {
            if (!seen.has(t) && seen.size < 4) { seen.add(t); plus(`Vielfalt [${t}]`, 3, n); }
          }
          minus('Milchbar-Konkurrenz', 4, is('milchbar'));
          break;
        }
        case 'katzenminze':
          break;
        case 'dachgarten': {
          const srcs = sorted.filter((o) => o.id !== b.id && (o.x === b.x || o.y === b.y) && tagsOf(s, o.type).includes('Ruhe'));
          for (const o of srcs.slice(0, 6)) plus('Dachblick', 2, o);
          minus('Turm-Schatten', 6, is('dachgarten'));
          break;
        }
      }
      rule('Katzenminze', has(s, 'zoomie') ? 5 : 3, is('katzenminze'));
      if (has(s, 'hecken') && tags.includes('Ruhe')) {
        const f = ns.find((n) => tagsOf(s, n.type).includes('Futter'));
        if (f) plus('Schalldichte Hecken', 2, f);
      }
      if (adjacent(mimi, b) && mimiBonus > 0) plus('Entdeckerdrang', mimiBonus, mimi);
      if (has(s, 'flausch') && adjacent(waldi, b) && tags.includes('Ruhe')) plus('Flausch-Aura', 3, waldi);
    }

    let mult = 1;
    const multParts: { label: string; amount: number }[] = [];
    const addMult = (label: string, amount: number) => { mult *= amount; multParts.push({ label, amount }); };
    if (same(waldi, b)) addMult('Waldi', 2);
    if (isEvent(s, 'sonnenstrahl', 'A') && b.y === s.event.row) addMult('Sonnenstrahl', 1.5);
    if (isEvent(s, 'sommerregen', 'A') && (tags.includes('Aussicht') || (b.type === 'kartonburg' && !has(s, 'architektin')))) addMult('Regen', 0.5);
    if (isEvent(s, 'fischmarkt', 'A') && tags.includes('Futter')) addMult('Fischmarkt', 2);
    if (isEvent(s, 'vollmond', 'A') && tags.includes('Aktion')) addMult('Vollmond', 2);
    mult = Math.min(BUILDING_MULT_CAP, mult);

    const jetteBonus = inJetteLine(s, b) ? adjPos * 0.25 : 0;
    const sp = blocked ? 0 : Math.max(0, (base + adjPos + adjNeg) * mult + jetteBonus);
    return { id: b.id, type: b.type, pos, base, adjPos, adjNeg, mult, jetteBonus, sp, blocked, parts, baseParts, multParts, ruhe };
  });

  let pairRuhe = 0;
  for (const a of sorted) {
    for (const p of [{ x: a.x + 1, y: a.y }, { x: a.x, y: a.y + 1 }]) {
      const b = grid.get(key(p));
      if (!b || p.x >= SIZE) continue;
      let pen = Math.max(pairPenalty(s, a, b), pairPenalty(s, b, a));
      if (!pen || shielded(a) || shielded(b)) continue;
      if (has(s, 'hecken') && ruheFutterPair(s, a, b)) pen /= 2;
      pairRuhe -= pen;
      conflict.add(key(a));
      conflict.add(key(b));
      links.push({ from: { x: a.x, y: a.y }, to: { x: b.x, y: b.y }, kind: 'neg', label: 'Ruhe-Konflikt', amount: -pen });
    }
  }

  const waldiAura = 5 * neighbors(waldi).filter((p) => {
    const n = grid.get(key(p));
    return n && tagsOf(s, n.type).includes('Ruhe');
  }).length;
  const goldenRuhe = 10 * s.golden.filter((id) => s.buildings.some((b) => b.id === id)).length;
  const konzert = has(s, 'konzert') && catsConnected(s);
  const eventRuhe = eventRuheDelta(s);
  const ruheParts: RuheInfo[] = [
    { label: 'Basis', amount: 50 },
    { label: 'Gebäude', amount: buildingRuhe },
    { label: 'Konflikte', amount: pairRuhe },
    { label: 'Waldis Aura', amount: waldiAura },
    { label: 'Vergoldet', amount: goldenRuhe },
    { label: 'Event', amount: eventRuhe },
    { label: 'Dreier-Konzert', amount: konzert ? 5 : 0 },
  ];
  const ruhe = Math.max(0, Math.min(100, ruheParts.reduce((a, r) => a + r.amount, 0)));

  const eventInstantSp = isEvent(s, 'besuch', 'A') ? 15 : 0;
  const sparbuchBonus = has(s, 'sparbuch') ? Math.min(8, Math.floor(s.leckerli / 2)) : 0;
  const konzertBonus = konzert ? 10 : 0;
  const subtotal = scores.reduce((a, b) => a + b.sp, 0) + eventInstantSp + sparbuchBonus + konzertBonus;
  const threshold = has(s, 'samtpfoten') ? 65 : 75;
  const mult = ruheMultiplier(ruhe, threshold);
  const ruheLabel = mult === 1.5 ? 'Tiefenentspannt' : mult === 1 ? 'Gemütlich' : 'Unruhig';
  return {
    buildings: scores, links, conflict: [...conflict], eventInstantSp, sparbuchBonus, konzertBonus,
    subtotal, ruhe, ruheParts, ruheMultiplier: mult, ruheLabel, threshold, finalSp: Math.round(subtotal * mult),
  };
}

export function eventRuheDelta(s: Pick<GameState, 'event'>): number {
  const c = s.event.choice;
  if (!c) return 0;
  const table: Partial<Record<EventId, [number, number]>> = {
    paket: [-5, 0], besuch: [-15, 15], fischmarkt: [-10, 5], staubsauger: [-10, 10], tauben: [-8, 10], vollmond: [-20, 0],
  };
  const v = table[s.event.id];
  return v ? v[c === 'A' ? 0 : 1] : 0;
}
