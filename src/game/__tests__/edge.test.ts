import { describe, expect, it } from 'vitest';
import {
  applyAction, autoPlaceKartons, canAfford, canApply, canChooseEvent, canUndo, canUseActive,
  chooseEvent, continueFromEvening, endDay, freeTiles, newRun, pickUpgrade, startEndless, undo,
} from '../engine';
import type { GameState } from '../state';
import {
  RUN_KEY, SCORES_KEY, SETTINGS_KEY, deserializeRun, loadRun, loadScores, loadSettings, recordRun,
  serializeRun, type Highscores, type KeyValueStore,
} from '../storage';
import { fixture, put } from './helpers';

function memStore(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  const removed: string[] = [];
  const store: KeyValueStore = {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => { removed.push(k); m.delete(k); },
  };
  return { store, m, removed };
}

const mutate = (f: (s: any) => void) => { const s: any = JSON.parse(serializeRun(newRun(3))); f(s); return JSON.stringify(s); };

describe('storage validation', () => {
  it('rejects corrupt, partial and old runs', () => {
    for (const raw of ['{', 'null', '[]', '"x"', '{"version":1}', '{"version":0}']) expect(deserializeRun(raw)).toBeNull();
    const bad: ((s: any) => void)[] = [
      (s) => { s.version = 0; },
      (s) => { delete s.runId; },
      (s) => { s.leckerli = -1; },
      (s) => { s.hearts = '2'; },
      (s) => { s.mimiShield = 1; },
      (s) => { s.phase = 'night'; },
      (s) => { s.phase = 'evening'; s.event.choice = 'A'; s.history = []; },
      (s) => { delete s.cats.waldi; },
      (s) => { s.cats.jette.x = 6; },
      (s) => { s.cats.mimi.moves = null; },
      (s) => { s.cats.waldi.x = s.cats.mimi.x; s.cats.waldi.y = s.cats.mimi.y; },
      (s) => { delete s.terrain.hofbaum; },
      (s) => { s.terrain.sonnenfenster.y = -1; },
      (s) => { s.upgrades = ['nope']; },
      (s) => { s.upgrades = null; },
      (s) => { s.shop = ['castle', 'milchbar', 'fischbude']; },
      (s) => { s.golden = [99]; },
      (s) => { s.draft = 'x'; },
      (s) => { s.event.id = 'earthquake'; },
      (s) => { s.event = null; },
      (s) => { s.buildings = [{ id: 1, type: 'x', x: 0, y: 5 }]; s.nextId = 2; },
      (s) => { s.buildings = [{ id: 1, type: 'milchbar', x: 9, y: 5 }]; s.nextId = 2; },
      (s) => { s.history = [{ day: 1 }]; },
      (s) => { s.undo = { version: 1 }; },
    ];
    for (const f of bad) expect(deserializeRun(mutate(f))).toBeNull();
  });

  it('clears a corrupt run on load', () => {
    const { store, m, removed } = memStore({ [RUN_KEY]: '{"version":1,"day":2}' });
    expect(loadRun(store)).toBeNull();
    expect(removed).toEqual([RUN_KEY]);
    expect(m.has(RUN_KEY)).toBe(false);
    const empty = memStore();
    expect(loadRun(empty.store)).toBeNull();
    expect(empty.removed).toEqual([]);
  });

  it('accepts every phase of a real run', () => {
    let s = newRun(11);
    s.hearts = 20;
    const ok = (x: GameState) => expect(deserializeRun(serializeRun(x))).toEqual(x);
    while (s.phase !== 'victory') {
      ok(s);
      s = chooseEvent(s, 'A'); ok(s);
      const t = freeTiles(s)[0];
      if (t && s.leckerli >= 7) { s = applyAction(s, { kind: 'build', slot: 0, pos: t }); ok(s); }
      s = endDay(s); ok(s);
      s = continueFromEvening(s); ok(s);
      if (s.phase === 'draft') s = pickUpgrade(s, s.draft[0]);
    }
    s = startEndless(s); ok(s);
  });

  it('normalizes broken highscores', () => {
    const run = continueFromEvening(endDay(Object.assign(fixture(), { day: 7 })));
    for (const raw of ['{"runs":[],"wonIds":null}', '{"runs":[null,1],"best7":"x"}', '[]', 'garbage', '{"wins":-3,"wonIds":[1,"a"]}']) {
      const { store } = memStore({ [SCORES_KEY]: raw });
      const h = loadScores(store);
      expect(Array.isArray(h.wonIds) && Array.isArray(h.runs)).toBe(true);
      expect(h.best7).toBe(0);
      expect(() => recordRun(h, run, 'r', 1)).not.toThrow();
    }
    const direct = recordRun({ runs: [], wonIds: null } as unknown as Highscores, run, 'r', 1);
    expect(direct.wins).toBe(1);
  });

  it('normalizes broken settings', () => {
    for (const raw of ['{"muted":"yes","reducedMotion":3}', 'null', '[]', '{']) {
      expect(loadSettings(memStore({ [SETTINGS_KEY]: raw }).store)).toEqual({ muted: false, reducedMotion: null });
    }
    expect(loadSettings(memStore({ [SETTINGS_KEY]: '{"muted":true,"reducedMotion":false}' }).store)).toEqual({ muted: true, reducedMotion: false });
  });
});

describe('Paketlieferung on a crowded board', () => {
  const crowded = (free: number) => {
    const s = fixture();
    const tiles = freeTiles(s);
    for (const p of tiles.slice(free)) put(s, 'sonnenplatz', p.x, p.y);
    s.event = { ...s.event, id: 'paket', choice: null };
    s.phase = 'event';
    return chooseEvent(s, 'A');
  };
  it('0 free tiles gives no pending Kartons', () => {
    const s = crowded(0);
    expect(s.freeKartons).toBe(0);
    expect(autoPlaceKartons(s)).toBe(s);
    expect(endDay(s).phase).toBe('evening');
  });
  it('1 free tile gives one Karton', () => {
    const s = crowded(1);
    expect(s.freeKartons).toBe(1);
    const a = autoPlaceKartons(s);
    expect(a.freeKartons).toBe(0);
    expect(a.buildings.filter((b) => b.type === 'kartonburg')).toHaveLength(1);
  });
  it('filling the last tile clears pending Kartons', () => {
    const s = fixture();
    for (const p of freeTiles(s).slice(1)) put(s, 'sonnenplatz', p.x, p.y);
    s.freeKartons = 1;
    s.shop = ['milchbar', 'fischbude', 'kratzbaum'];
    const n = applyAction(s, { kind: 'build', slot: 0, pos: freeTiles(s)[0] });
    expect(n.freeKartons).toBe(0);
  });
});

describe('Vollmond-Zoomies B', () => {
  it('is unavailable below 4 L', () => {
    const s = newRun(4);
    s.event.id = 'vollmond'; s.leckerli = 3;
    expect(canChooseEvent(s, 'B')).toBe(false);
    expect(chooseEvent(s, 'B')).toBe(s);
    s.leckerli = 4;
    expect(chooseEvent(s, 'B').leckerli).toBe(0);
  });

  it('allows a second active, undo restores it, and no double gilding', () => {
    let s = fixture({ event: ['vollmond', 'B'] });
    put(s, 'sonnenplatz', 1, 1);
    s = applyAction(s, { kind: 'waldi', pos: { x: 1, y: 1 } });
    expect(s.cats.waldi.actives).toBe(1);
    expect(canApply(s, { kind: 'waldi', pos: { x: 1, y: 1 } })).toBe(false);
    expect(canUseActive(s, 'waldi')).toBe(false);
    put(s, 'kratzbaum', 3, 3);
    expect(canUseActive(s, 'waldi')).toBe(true);
    const twice = applyAction(s, { kind: 'waldi', pos: { x: 3, y: 3 } });
    expect(twice.cats.waldi.actives).toBe(0);
    expect(twice.golden).toHaveLength(2);
    expect(twice.leckerli).toBe(s.leckerli + 2);
    const back = undo(twice);
    expect(back.cats.waldi.actives).toBe(1);
    expect(back.golden).toHaveLength(1);
    expect(back.leckerli).toBe(s.leckerli);
  });
});

describe('undo boundaries and affordability', () => {
  it('no undo right after chooseEvent or endDay', () => {
    const s = chooseEvent(newRun(8), 'A');
    expect(canUndo(s)).toBe(false);
    const moved = applyAction(s, { kind: 'mimi', pos: freeTiles(s).find((p) => canApply(s, { kind: 'mimi', pos: p, option: 'A' }))!, option: 'A' });
    expect(canUndo(moved)).toBe(true);
    expect(canUndo(endDay(moved))).toBe(false);
  });
  it('canAfford respects Pfoten-Rabatt', () => {
    const s = fixture();
    s.leckerli = 3;
    expect(canAfford(s, 'fensterbank')).toBe(false);
    s.upgrades.push('rabatt');
    expect(canAfford(s, 'fensterbank')).toBe(true);
  });
});
