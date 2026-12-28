import { describe, expect, it } from 'vitest';
import { BUILDING_TYPES, EVENT_IDS, UPGRADE_IDS, UPGRADES } from '../data';
import {
  applyAction, canApply, chooseEvent, continueFromEvening, endDay, eveningScore, generateDraft,
  isPerfect, livePreview, newRun, pickUpgrade, rarityWeights, reroll, undo,
} from '../engine';
import { scoreBoard } from '../scoring';
import { clearRun, loadRun, saveRun, type KeyValueStore } from '../storage';
import { fixture, put } from './helpers';

describe('content counts', () => {
  it('has 9 buildings, 12 upgrades, 8 events', () => {
    expect(BUILDING_TYPES).toHaveLength(9);
    expect(UPGRADE_IDS).toHaveLength(12);
    expect(EVENT_IDS).toHaveLength(8);
  });
});

describe('run setup', () => {
  it('is deterministic per seed and places anchors legally', () => {
    expect(newRun(7)).toEqual(newRun(7));
    for (let seed = 0; seed < 40; seed++) {
      const s = newRun(seed);
      expect(s.terrain.sonnenfenster.y).toBe(0);
      const h = s.terrain.hofbaum;
      expect(h.x >= 1 && h.x <= 4 && h.y >= 1 && h.y <= 4).toBe(true);
      const cats = Object.values(s.cats).map((c) => `${c.x},${c.y}`);
      expect(new Set(cats).size).toBe(3);
      expect(cats).not.toContain(`${h.x},${h.y}`);
      expect(new Set(s.shop).size).toBe(3);
      expect(s.leckerli).toBe(8);
      expect(s.hearts).toBe(2);
    }
  });

  it('refills the shop without duplicates', () => {
    const s = fixture();
    const n = applyAction(s, { kind: 'build', slot: 0, pos: { x: 2, y: 2 } });
    expect(new Set(n.shop).size).toBe(3);
    expect(n.shop[0]).not.toBe(s.shop[0]);
  });
});

describe('undo details', () => {
  it('undoes cat moves and actives', () => {
    const s = fixture();
    const m = applyAction(s, { kind: 'move', cat: 'waldi', pos: { x: 2, y: 2 } });
    expect(undo(m).cats.waldi).toMatchObject({ x: 5, y: 3, moves: 1 });
    const a = applyAction(s, { kind: 'mimi', pos: { x: 2, y: 2 }, option: 'A' });
    expect(undo(a).leckerli).toBe(20);
    expect(undo(a).mimiShield).toBe(false);
  });
  it('a reroll cannot be undone and does not consume the daily undo', () => {
    const r = reroll(fixture());
    expect(undo(r)).toBe(r);
    expect(r.undoLeft).toBe(1);
  });
  it('actives are limited to once per day', () => {
    const s = applyAction(fixture(), { kind: 'mimi', pos: { x: 2, y: 2 }, option: 'A' });
    expect(canApply(s, { kind: 'mimi', pos: { x: 1, y: 1 }, option: 'A' })).toBe(false);
  });
});

describe('draft curve', () => {
  it('uses the spec rarity weights', () => {
    expect(rarityWeights(1)).toEqual({ common: 70, uncommon: 25, rare: 5 });
    expect(rarityWeights(2)).toEqual(rarityWeights(1));
    expect(rarityWeights(3)).toEqual({ common: 55, uncommon: 33, rare: 12 });
    expect(rarityWeights(5)).toEqual({ common: 40, uncommon: 40, rare: 20 });
    expect(rarityWeights(12)).toEqual(rarityWeights(5));
  });
  it('later drafts offer more rares', () => {
    const count = (day: number) => {
      let n = 0;
      for (let seed = 0; seed < 300; seed++) {
        const s = newRun(seed); s.day = day;
        n += generateDraft(s).filter((u) => UPGRADES[u].tier === 'rare').length;
      }
      return n;
    };
    expect(count(6)).toBeGreaterThan(count(1));
  });
  it('never offers owned cards and skip gives +2 L', () => {
    let s = fixture({ upgrades: ['goldene', 'rabatt'] });
    s = continueFromEvening(endDay(s));
    expect(s.draft).not.toContain('goldene');
    const before = s.leckerli;
    s = pickUpgrade(s, null);
    expect(s.leckerli).toBe(before + 2 + 6);
  });
  it('skips the draft when the pool is empty', () => {
    const s = fixture({ upgrades: [...UPGRADE_IDS] });
    const n = continueFromEvening(endDay(s));
    expect(n.phase).toBe('event');
    expect(n.day).toBe(2);
  });
});

describe('scoring identity', () => {
  it('preview of an action equals the evening score after applying it', () => {
    const s = fixture();
    put(s, 'sonnenplatz', 2, 2);
    s.shop = ['fensterbank', 'kratzbaum', 'milchbar'];
    const a = { kind: 'build' as const, slot: 0, pos: { x: 2, y: 1 } };
    const p = livePreview(s, a);
    const after = applyAction(s, a);
    expect(p).toEqual(eveningScore(after));
    expect(p).toEqual(scoreBoard(after));
    expect(endDay(after).history[0].sp).toBe(p.finalSp);
  });
  it('perfect day threshold is inclusive 130%', () => {
    expect(isPerfect(65, 50)).toBe(true);
    expect(isPerfect(64, 50)).toBe(false);
  });
  it('plays a full deterministic 7-day run', () => {
    let s = newRun(99);
    s.hearts = 20;
    const seen = new Set<string>();
    while (s.phase !== 'victory') {
      seen.add(s.event.id);
      s = chooseEvent(s, 'A');
      s = continueFromEvening(endDay(s));
      if (s.phase === 'draft') s = pickUpgrade(s, s.draft[0]);
    }
    expect(seen.size).toBe(7);
    expect(s.upgrades).toHaveLength(6);
  });
});

describe('storage', () => {
  it('saves, loads and clears', () => {
    const m = new Map<string, string>();
    const store: KeyValueStore = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
    const s = newRun(5);
    saveRun(store, s);
    expect(loadRun(store)).toEqual(s);
    clearRun(store);
    expect(loadRun(store)).toBeNull();
  });
});
