import { describe, expect, it } from 'vitest';
import { UPGRADES, targetForDay } from '../data';
import {
  applyAction, autoPlaceKartons, buildCost, canApply, canChooseEvent, canUndo, chooseEvent,
  continueFromEvening, drawEvent, endDay, eveningScore, generateDraft, livePreview,
  morningIncome, newRun, pickUpgrade, reroll, rerollCost, startEndless, toggleJetteAxis, undo,
} from '../engine';
import { buildingAt, scoreBoard } from '../scoring';
import { deserializeRun, emptyScores, recordRun, serializeRun } from '../storage';
import { at, fixture, put } from './helpers';

describe('cats: passives & actives', () => {
  it('Mimi passive counts distinct neighbour types capped at 3', () => {
    const s = fixture();
    Object.assign(s.cats.mimi, { x: 2, y: 2 });
    put(s, 'sonnenplatz', 2, 1); put(s, 'fensterbank', 1, 2); put(s, 'kratzbaum', 3, 2); put(s, 'milchbar', 2, 3);
    expect(at(s, 2, 1).parts.find((p) => p.label === 'Entdeckerdrang')?.amount).toBe(3);
  });

  it('Mimi active is deterministic A (+3/+5 L) or B (free Kartonburg) and shields neighbours', () => {
    let s = fixture();
    put(s, 'fensterbank', 2, 1); put(s, 'fensterbank', 1, 1);
    put(s, 'sonnenplatz', 2, 3); put(s, 'fischbude', 3, 3);
    expect(at(s, 2, 1).adjNeg).toBe(-2);
    expect(scoreBoard(s).ruhe).toBe(50 + 5 - 10);

    const a = applyAction(s, { kind: 'mimi', pos: { x: 2, y: 2 }, option: 'A' });
    expect(a.leckerli).toBe(23);
    expect(at(a, 2, 1).adjNeg).toBe(0);
    expect(scoreBoard(a).ruhe).toBe(55);

    s.upgrades.push('schatzkarte');
    expect(applyAction(s, { kind: 'mimi', pos: { x: 2, y: 2 }, option: 'A' }).leckerli).toBe(25);

    const b = applyAction(s, { kind: 'mimi', pos: { x: 2, y: 2 }, option: 'B' });
    expect(b.leckerli).toBe(20);
    expect(buildingAt(b, { x: 2, y: 2 })?.type).toBe('kartonburg');
    expect(b.cats.mimi).toMatchObject({ x: 2, y: 2, actives: 0 });
  });

  it('Waldi passive & active (golden +2 L and +10% Ruhe)', () => {
    const s = fixture();
    put(s, 'sonnenplatz', 2, 2); put(s, 'kuschelhoehle', 2, 1);
    Object.assign(s.cats.waldi, { x: 2, y: 2 });
    expect(at(s, 2, 2).mult).toBe(2);
    expect(scoreBoard(s).ruhe).toBe(50 + 5 + 10 + 5);
    const g = applyAction(s, { kind: 'waldi', pos: { x: 2, y: 1 } });
    expect(g.leckerli).toBe(22);
    expect(scoreBoard(g).ruhe).toBe(80);
  });

  it('Jette axis toggle & swap active keeps cats in place', () => {
    let s = fixture();
    put(s, 'sonnenplatz', 1, 1); put(s, 'fischbude', 3, 3);
    Object.assign(s.cats.mimi, { x: 1, y: 1 });
    expect(toggleJetteAxis(s).jetteAxis).toBe('row');
    s = applyAction(s, { kind: 'jette', a: { x: 1, y: 1 }, b: { x: 3, y: 3 } });
    expect(buildingAt(s, { x: 1, y: 1 })?.type).toBe('fischbude');
    expect(buildingAt(s, { x: 3, y: 3 })?.type).toBe('sonnenplatz');
    expect(s.cats.mimi).toMatchObject({ x: 1, y: 1 });
  });

  it('cats do not block building, cannot overlap, and can sit on terrain', () => {
    let s = fixture();
    s.shop = ['sonnenplatz', 'fensterbank', 'kratzbaum'];
    expect(canApply(s, { kind: 'build', slot: 0, pos: { x: 5, y: 5 } })).toBe(true);
    expect(canApply(s, { kind: 'move', cat: 'mimi', pos: { x: 5, y: 3 } })).toBe(false);
    expect(canApply(s, { kind: 'move', cat: 'mimi', pos: { x: 0, y: 0 } })).toBe(true);
    s = applyAction(s, { kind: 'move', cat: 'mimi', pos: { x: 0, y: 0 } });
    expect(s.cats.mimi).toMatchObject({ x: 0, y: 0, moves: 0 });
  });
});

describe('economy, caps & undo', () => {
  it('cost floor 2 L and Pfoten-Rabatt max 1×/day', () => {
    let s = fixture({ upgrades: ['rabatt'] });
    s.shop = ['kartonburg', 'sonnenplatz', 'fensterbank'];
    expect(buildCost(s, 'kartonburg', { x: 4, y: 5 })).toEqual({ cost: 2, discounted: false });
    expect(buildCost(s, 'sonnenplatz', { x: 4, y: 5 })).toEqual({ cost: 2, discounted: true });
    expect(buildCost(s, 'sonnenplatz', { x: 1, y: 1 })).toEqual({ cost: 3, discounted: false });

    s = applyAction(s, { kind: 'build', slot: 1, pos: { x: 4, y: 5 } });
    expect(s.leckerli).toBe(18);
    expect(s.rabattUsed).toBe(true);
    expect(buildCost(s, 'fensterbank', { x: 5, y: 4 })).toEqual({ cost: 4, discounted: false });
  });

  it('Doppelte Portion adds +1 L once regardless of Futter count', () => {
    const s = fixture({ upgrades: ['portion'] });
    expect(morningIncome(s)).toBe(6);
    put(s, 'fischbude', 1, 1); put(s, 'fischbude', 2, 1); put(s, 'milchbar', 3, 1);
    expect(morningIncome(s)).toBe(6 + 2 + 2 + 1 + 1);
  });

  it('Mimis Schatzkarte gives 2 moves/day and Jettes Doppel-Kommando restricts to every 2 days', () => {
    let s = fixture({ upgrades: ['schatzkarte', 'doppel'] });
    s.hearts = 9;
    s = endDay(s); s = continueFromEvening(s); s = pickUpgrade(s, null);
    expect(s.cats.mimi.moves).toBe(2);
    expect(s.cats.jette.moves).toBe(1);
    s = chooseEvent(s, 'A');
    s = applyAction(s, { kind: 'move', cat: 'jette', pos: { x: 2, y: 2 } });
    s = endDay(s); s = continueFromEvening(s); s = pickUpgrade(s, null);
    expect(s.cats.jette.moves).toBe(0);
    s = chooseEvent(s, 'A');
    s = endDay(s); s = continueFromEvening(s); s = pickUpgrade(s, null);
    expect(s.cats.jette.moves).toBe(1);
  });

  it('1× free undo/day and rerolls clear undo', () => {
    let s = fixture();
    s.shop = ['sonnenplatz', 'fensterbank', 'kratzbaum'];
    s = applyAction(s, { kind: 'build', slot: 0, pos: { x: 2, y: 2 } });
    expect(canUndo(s)).toBe(true);
    s = undo(s);
    expect(s.buildings).toHaveLength(0);
    expect(s.leckerli).toBe(20);
    expect(s.undoLeft).toBe(0);
    expect(canUndo(s)).toBe(false);

    let r = fixture();
    r.shop = ['sonnenplatz', 'fensterbank', 'kratzbaum'];
    r = applyAction(r, { kind: 'build', slot: 0, pos: { x: 2, y: 2 } });
    expect(rerollCost(r)).toBe(0);
    r = reroll(r);
    expect(rerollCost(r)).toBe(2);
    expect(canUndo(r)).toBe(false);
    expect(r.leckerli).toBe(17);
    r = reroll(r);
    expect(r.leckerli).toBe(15);
  });
});

describe('all 8 morning events', () => {
  it('Sonnenstrahl-Welle A & B', () => {
    const a = fixture({ event: ['sonnenstrahl', 'A'] });
    put(a, 'kartonburg', 2, a.event.row);
    expect(a.leckerli).toBe(18);
    expect(at(a, 2, a.event.row).mult).toBe(1.5);
    const b = fixture({ event: ['sonnenstrahl', 'B'] });
    expect(b.leckerli).toBe(24);
  });

  it('Sommerregen A & B (B disabled when < 3 L)', () => {
    const a = fixture({ event: ['sommerregen', 'A'] });
    put(a, 'sonnenplatz', 2, 2); put(a, 'kartonburg', 3, 3); put(a, 'fensterbank', 1, 2);
    expect(at(a, 2, 2).base).toBe(9);
    expect(at(a, 3, 3).mult).toBe(0.5);
    expect(at(a, 1, 2).mult).toBe(0.5);

    const low = newRun(2);
    low.event.id = 'sommerregen'; low.leckerli = 2;
    expect(canChooseEvent(low, 'B')).toBe(false);
    const b = fixture({ event: ['sommerregen', 'B'] });
    put(b, 'kartonburg', 2, 2);
    expect(b.leckerli).toBe(17);
    expect(at(b, 2, 2).base).toBe(4);
  });

  it('Paketlieferung A & B', () => {
    let a = fixture({ event: ['paket', 'A'] });
    expect(a.freeKartons).toBe(2);
    expect(scoreBoard(a).ruhe).toBe(45);
    a = autoPlaceKartons(a);
    expect(a.freeKartons).toBe(0);
    expect(a.buildings.filter((b) => b.type === 'kartonburg')).toHaveLength(2);
    expect(fixture({ event: ['paket', 'B'] }).leckerli).toBe(24);
  });

  it('Besuch von Freunden A & B', () => {
    const a = fixture({ event: ['besuch', 'A'] });
    expect(a.leckerli).toBe(22);
    expect(scoreBoard(a).eventInstantSp).toBe(15);
    expect(scoreBoard(a).ruhe).toBe(35);
    const b = fixture({ event: ['besuch', 'B'] });
    expect(b.shop).toHaveLength(2);
    expect(scoreBoard(b).ruhe).toBe(65);
  });

  it('Fischmarkt-Tag A & B', () => {
    const base = newRun(3);
    base.event.id = 'fischmarkt'; base.leckerli = 10;
    for (let x = 0; x < 4; x++) put(base, 'fischbude', x, 2);
    const a = chooseEvent(base, 'A');
    expect(a.leckerli).toBe(13);
    expect(at(a, 0, 2).mult).toBe(2);
    const b = chooseEvent(base, 'B');
    expect(b.leckerli).toBe(13);
    expect(scoreBoard(b).ruhe).toBe(55);
  });

  it('Staubsauger-Alarm A & B', () => {
    const a = fixture({ event: ['staubsauger', 'A'] });
    put(a, 'dachgarten', a.event.zone.x, a.event.zone.y);
    expect(a.leckerli).toBe(25);
    expect(at(a, a.event.zone.x, a.event.zone.y).sp).toBe(0);
    expect(scoreBoard(a).ruhe).toBe(45);
    const b = fixture({ event: ['staubsauger', 'B'] });
    expect(b.cats.jette.actives).toBe(0);
    expect(scoreBoard(b).ruhe).toBe(60);
  });

  it('Tauben-Schwärme A & B', () => {
    const a = fixture({ event: ['tauben', 'A'] });
    put(a, 'fensterbank', 0, 2);
    expect(at(a, 0, 2).base).toBe(11);
    expect(scoreBoard(a).ruhe).toBe(42);
    const b = fixture({ event: ['tauben', 'B'] });
    put(b, 'fensterbank', 0, 2);
    expect(at(b, 0, 2).adjPos).toBe(0);
    expect(at(b, 0, 2).sp).toBe(5);
    expect(scoreBoard(b).ruhe).toBe(60);
  });

  it('Vollmond-Zoomies A & B (and never before day 4, no duplicates in 7-day run)', () => {
    const a = fixture({ event: ['vollmond', 'A'] });
    put(a, 'kratzbaum', 2, 2);
    expect(at(a, 2, 2).mult).toBe(2);
    expect(scoreBoard(a).ruhe).toBe(30);
    const b = fixture({ event: ['vollmond', 'B'] });
    expect(b.leckerli).toBe(16);
    expect(b.cats.mimi.actives).toBe(2);
    expect(b.cats.waldi.actives).toBe(2);
    expect(b.cats.jette.actives).toBe(2);

    for (let seed = 1; seed <= 30; seed++) {
      const s = newRun(seed);
      const seen = [s.event.id];
      expect(s.event.id).not.toBe('vollmond');
      for (let d = 2; d <= 7; d++) {
        s.day = d;
        const id = drawEvent(s);
        if (d < 4) expect(id).not.toBe('vollmond');
        expect(seen).not.toContain(id);
        seen.push(id);
      }
    }
  });
});

describe('draft rarity, pity timer, curve, endless & persistence', () => {
  it('max 1 rare per draft, no owned duplicates, pity timer guarantees uncommon+', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const s = newRun(seed);
      s.day = 6;
      const offer = generateDraft(s);
      expect(offer).toHaveLength(3);
      expect(new Set(offer).size).toBe(3);
      expect(offer.filter((u) => UPGRADES[u].tier === 'rare').length).toBeLessThanOrEqual(1);
    }
    const p = newRun(42);
    p.pity = 2;
    const offer = generateDraft(p);
    expect(offer.some((u) => UPGRADES[u].tier !== 'common')).toBe(true);
    expect(p.pity).toBe(0);
  });

  it('7-day target curve, perfect day +2 L, hearts/gameover, endless +35/day', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(targetForDay)).toEqual([25, 45, 65, 85, 120, 150, 180, 215, 250, 285]);

    // Live preview === evening cascade
    let s = fixture();
    put(s, 'kuschelhoehle', 2, 2); put(s, 'sonnenplatz', 1, 0); put(s, 'fensterbank', 0, 1);
    const preview = livePreview(s);
    const ev = eveningScore(s);
    expect(preview).toEqual(ev);

    // Perfect day bonus (+2 L next morning)
    s.leckerli = 0;
    for (let x = 0; x < 4; x++) put(s, 'kuschelhoehle', x, 3);
    const r = scoreBoard(s);
    expect(r.finalSp).toBeGreaterThanOrEqual(33);
    s = endDay(s);
    expect(s.history[0].perfect).toBe(true);
    s = continueFromEvening(s);
    s = pickUpgrade(s, s.draft[0]);
    expect(s.leckerli).toBe(8); // 6 base + 2 perfect

    // Game over at 0 hearts
    let lose = fixture();
    lose = endDay(lose);
    expect(lose.hearts).toBe(1);
    lose = continueFromEvening(lose);
    lose = pickUpgrade(lose, null);
    lose = chooseEvent(lose, 'A');
    lose = endDay(lose);
    expect(lose.hearts).toBe(0);
    lose = continueFromEvening(lose);
    expect(lose.phase).toBe('gameover');

    // Victory at day 7 -> endless day 8
    let win = fixture();
    win.day = 7;
    win.hearts = 2;
    win = endDay(win);
    win = continueFromEvening(win);
    expect(win.phase).toBe('victory');
    expect(win.won).toBe(true);
    win = startEndless(win);
    expect(win.endless).toBe(true);
    expect(win.phase).toBe('draft');
    win = pickUpgrade(win, null);
    expect(win.day).toBe(8);
  });

  it('run serialization & idempotent highscore recording', () => {
    let s = fixture();
    s.day = 7;
    s = continueFromEvening(endDay(s));
    const roundtrip = deserializeRun(serializeRun(s));
    expect(roundtrip).toEqual(s);

    let scores = recordRun(emptyScores(), s, 'run-1', 1000);
    scores = recordRun(scores, s, 'run-1', 2000);
    expect(scores.wins).toBe(1);
    expect(scores.runs).toHaveLength(1);
  });
});
