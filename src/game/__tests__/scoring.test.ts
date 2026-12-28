import { describe, expect, it } from 'vitest';
import { ruheMultiplier, scoreBoard, tagsOf } from '../scoring';
import { at, fixture, partSum, put } from './helpers';

describe('building synergies', () => {
  it('Sonnenplatz: Fensterbank and both terrain anchors', () => {
    const s = fixture();
    put(s, 'sonnenplatz', 1, 0); // next to sonnenfenster (0,0)
    expect(at(s, 1, 0).adjPos).toBe(5);
    put(s, 'fensterbank', 1, 1);
    expect(at(s, 1, 0).adjPos).toBe(10);
    put(s, 'sonnenplatz', 3, 4); // next to hofbaum (4,4)
    expect(at(s, 3, 4).adjPos).toBe(5);
  });

  it('Sonnenplatz: negative Ruhe next to Katzenminze and Fischbude', () => {
    const s = fixture();
    put(s, 'sonnenplatz', 2, 2);
    put(s, 'katzenminze', 2, 3);
    expect(scoreBoard(s).ruhe).toBe(50 + 5 - 5 - 8);
  });

  it('Fensterbank: edge once, neighbours, negative stack', () => {
    const s = fixture();
    put(s, 'fensterbank', 0, 5);
    expect(at(s, 0, 5).adjPos).toBe(4);
    put(s, 'kratzbaum', 0, 4);
    put(s, 'sonnenplatz', 1, 5);
    expect(at(s, 0, 5).adjPos).toBe(12);
    const t = fixture();
    put(t, 'fensterbank', 2, 2); put(t, 'fensterbank', 2, 3);
    expect(at(t, 2, 2).adjNeg).toBe(-2);
    expect(at(t, 2, 2).sp).toBe(3);
  });

  it('Kratzbaum: all rules', () => {
    const s = fixture();
    put(s, 'kratzbaum', 2, 2);
    put(s, 'fischbude', 2, 1);
    put(s, 'kuschelhoehle', 1, 2);
    put(s, 'dachgarten', 3, 2);
    put(s, 'katzenminze', 2, 3);
    const b = at(s, 2, 2);
    expect(partSum(b, 'Kratz-Revier')).toBe(10);
    expect(partSum(b, 'Ausblick')).toBe(3);
    expect(partSum(b, 'Minz-Rausch')).toBe(6);
    expect(partSum(b, 'Katzenminze')).toBe(3);
    // 50 + 10 + 5 - 5 - 6 (hoehle/kratz) - 5 (kratz/minze)
    expect(scoreBoard(s).ruhe).toBe(49);
  });

  it('Fischbude: positive and negative', () => {
    const s = fixture();
    put(s, 'fischbude', 2, 2);
    put(s, 'kratzbaum', 2, 1);
    put(s, 'milchbar', 3, 2);
    expect(at(s, 2, 2).adjPos).toBe(8);
    put(s, 'kuschelhoehle', 1, 2);
    expect(scoreBoard(s).ruhe).toBe(50);
  });

  it('Kuschelhöhle: Stille Oase and Aktion penalty', () => {
    const s = fixture();
    put(s, 'kuschelhoehle', 2, 2);
    put(s, 'sonnenplatz', 2, 1);
    expect(at(s, 2, 2).adjPos).toBe(8);
    put(s, 'kartonburg', 1, 2);
    expect(at(s, 2, 2).adjPos).toBe(0);
    expect(scoreBoard(s).ruhe).toBe(50 + 10 + 5 - 6);
    const t = fixture();
    put(t, 'kuschelhoehle', 2, 2); put(t, 'milchbar', 2, 1);
    expect(at(t, 2, 2).adjPos).toBe(0);
  });

  it('Kartonburg: cluster and Mimi', () => {
    const s = fixture();
    put(s, 'kartonburg', 2, 2); put(s, 'kartonburg', 2, 3);
    expect(at(s, 2, 2).adjPos).toBe(4);
    s.cats.mimi.x = 1; s.cats.mimi.y = 2;
    expect(at(s, 2, 2).adjPos).toBe(4 + 6 + 1);
  });

  it('Milchbar: distinct tags up to 12, duplicate penalty', () => {
    const s = fixture();
    put(s, 'milchbar', 2, 2);
    put(s, 'katzenminze', 2, 1); // Ruhe + Aktion
    put(s, 'fischbude', 1, 2);
    put(s, 'dachgarten', 3, 2);
    expect(partSum(at(s, 2, 2), 'Vielfalt')).toBe(12);
    put(s, 'milchbar', 2, 3);
    expect(at(s, 2, 2).adjNeg).toBe(-4);
  });

  it('Katzenminze-Beet boosts neighbours and lowers Ruhe', () => {
    const s = fixture();
    put(s, 'katzenminze', 2, 2);
    expect(scoreBoard(s).ruhe).toBe(45);
    put(s, 'kartonburg', 2, 1);
    expect(at(s, 2, 1).adjPos).toBe(3);
    expect(at(s, 2, 2).adjPos).toBe(0);
  });

  it('Dachgarten-Turm: row and column Ruhe, cap 12, negative', () => {
    const s = fixture();
    put(s, 'dachgarten', 0, 1);
    put(s, 'sonnenplatz', 3, 1);
    put(s, 'kuschelhoehle', 0, 4);
    expect(at(s, 0, 1).adjPos).toBe(4);
    put(s, 'dachgarten', 1, 1);
    expect(at(s, 0, 1).adjNeg).toBe(-6);
    const t = fixture();
    put(t, 'dachgarten', 1, 1);
    for (const [x, y] of [[0, 1], [2, 1], [3, 1], [4, 1], [1, 0], [1, 2], [1, 3]]) put(t, 'sonnenplatz', x, y);
    expect(at(t, 1, 1).adjPos).toBe(12);
  });
});

describe('anti-snowball caps', () => {
  it('Nachbar-Cap limits the same bonus to 3×', () => {
    const s = fixture();
    put(s, 'kartonburg', 2, 2);
    for (const [x, y] of [[1, 2], [3, 2], [2, 1], [2, 3]]) put(s, 'kartonburg', x, y);
    expect(at(s, 2, 2).adjPos).toBe(12);
    const t = fixture();
    put(t, 'fensterbank', 2, 2);
    for (const [x, y] of [[1, 2], [3, 2], [2, 1], [2, 3]]) put(t, 'katzenminze', x, y);
    expect(at(t, 2, 2).adjPos).toBe(9);
  });

  it('Gebäude-Mult-Cap is ×2.0', () => {
    const s = fixture({ event: ['vollmond', 'A'] });
    put(s, 'kratzbaum', 2, 2);
    s.cats.waldi.x = 2; s.cats.waldi.y = 2;
    expect(at(s, 2, 2).mult).toBe(2);
    expect(at(s, 2, 2).sp).toBe(10);
  });

  it('Waldi does not double Jette bonus', () => {
    const s = fixture();
    put(s, 'kuschelhoehle', 2, 2);
    s.cats.waldi.x = 2; s.cats.waldi.y = 2;
    s.cats.jette.x = 2; s.cats.jette.y = 0;
    const b = at(s, 2, 2);
    expect(b.jetteBonus).toBe(2);
    expect(b.sp).toBe((4 + 8) * 2 + 2);
  });

  it('Paar-Ruhe only once per pair using the higher penalty', () => {
    const s = fixture();
    put(s, 'sonnenplatz', 2, 2);
    put(s, 'fischbude', 3, 2);
    const r = scoreBoard(s);
    expect(r.ruhe).toBe(50 + 5 - 10);
    expect(r.links.filter((l) => l.label === 'Ruhe-Konflikt')).toHaveLength(1);
  });

  it('building SP never negative', () => {
    const s = fixture();
    put(s, 'dachgarten', 2, 2);
    for (const [x, y] of [[1, 2], [3, 2], [2, 1]]) put(s, 'dachgarten', x, y);
    expect(at(s, 2, 2).sp).toBe(0);
  });

  it('Ruhe thresholds, clamp and rounding', () => {
    expect(ruheMultiplier(75)).toBe(1.5);
    expect(ruheMultiplier(74)).toBe(1);
    expect(ruheMultiplier(40)).toBe(1);
    expect(ruheMultiplier(39.5)).toBe(0.75);
    const s = fixture();
    for (let x = 0; x < 5; x++) put(s, 'kuschelhoehle', x, 2);
    put(s, 'kuschelhoehle', 0, 3);
    expect(scoreBoard(s).ruhe).toBe(100);
    const t = fixture();
    put(t, 'kartonburg', 2, 2); put(t, 'kartonburg', 2, 3);
    t.cats.jette.x = 2; t.cats.jette.y = 0;
    const r = scoreBoard(t);
    expect(r.subtotal).toBe(14);
    expect(r.finalSp).toBe(Math.round(r.subtotal * r.ruheMultiplier));
  });
});

describe('scoring upgrades', () => {
  it('Goldene Morgenstunde', () => {
    const s = fixture({ upgrades: ['goldene'] });
    put(s, 'sonnenplatz', 2, 2); put(s, 'fensterbank', 0, 4); put(s, 'kratzbaum', 3, 5);
    expect(at(s, 2, 2).base).toBe(7);
    expect(at(s, 0, 4).base).toBe(8);
    expect(at(s, 3, 5).base).toBe(5);
    expect(scoreBoard(s).ruhe).toBe(61);
  });

  it('Leckerli-Sparbuch capped at 8', () => {
    const s = fixture({ upgrades: ['sparbuch'] });
    s.leckerli = 7;
    expect(scoreBoard(s).sparbuchBonus).toBe(3);
    s.leckerli = 40;
    expect(scoreBoard(s).sparbuchBonus).toBe(8);
  });

  it('Karton-Architektin adds Ruhe and rain immunity', () => {
    const s = fixture({ upgrades: ['architektin'], event: ['sommerregen', 'A'] });
    put(s, 'kartonburg', 2, 2);
    expect(tagsOf(s, 'kartonburg')).toContain('Ruhe');
    expect(at(s, 2, 2).mult).toBe(1);
    expect(at(s, 2, 2).base).toBe(7);
  });

  it('Samtpfoten-Ruhe lowers threshold to 65', () => {
    const s = fixture();
    put(s, 'kuschelhoehle', 2, 2); put(s, 'sonnenplatz', 0, 4);
    expect(scoreBoard(s).ruheLabel).toBe('Gemütlich');
    s.upgrades.push('samtpfoten');
    expect(scoreBoard(s).ruheLabel).toBe('Tiefenentspannt');
  });

  it('Zoomie-Kontrolle', () => {
    const s = fixture({ upgrades: ['zoomie'] });
    put(s, 'katzenminze', 2, 2); put(s, 'kartonburg', 2, 1);
    expect(scoreBoard(s).ruhe).toBe(48);
    expect(at(s, 2, 1).adjPos).toBe(5);
  });

  it('Schalldichte Hecken', () => {
    const s = fixture({ upgrades: ['hecken'] });
    put(s, 'sonnenplatz', 2, 2); put(s, 'fischbude', 3, 2); put(s, 'milchbar', 1, 2);
    expect(scoreBoard(s).ruhe).toBe(50);
    expect(partSum(at(s, 2, 2), 'Schalldichte')).toBe(2);
  });

  it('Waldis Flausch-Aura', () => {
    const s = fixture({ upgrades: ['flausch'] });
    s.cats.waldi.x = 2; s.cats.waldi.y = 2;
    put(s, 'kratzbaum', 2, 2); put(s, 'sonnenplatz', 2, 1); put(s, 'kartonburg', 1, 2);
    expect(at(s, 2, 2).mult).toBe(2);
    expect(partSum(at(s, 2, 1), 'Flausch')).toBe(3);
    expect(partSum(at(s, 1, 2), 'Flausch')).toBe(0);
  });

  it('Jettes Doppel-Kommando cross aura', () => {
    const s = fixture({ upgrades: ['doppel'] });
    s.cats.jette.x = 1; s.cats.jette.y = 1;
    put(s, 'kuschelhoehle', 1, 3); put(s, 'kuschelhoehle', 3, 1); put(s, 'kuschelhoehle', 3, 3);
    expect(at(s, 1, 3).jetteBonus).toBe(2);
    expect(at(s, 3, 1).jetteBonus).toBe(2);
    expect(at(s, 3, 3).jetteBonus).toBe(0);
  });

  it('Dreier-Schnurr-Konzert needs orthogonal connection', () => {
    const s = fixture({ upgrades: ['konzert'] });
    expect(scoreBoard(s).konzertBonus).toBe(0);
    Object.assign(s.cats.mimi, { x: 1, y: 1 });
    Object.assign(s.cats.waldi, { x: 2, y: 1 });
    Object.assign(s.cats.jette, { x: 2, y: 2 });
    const r = scoreBoard(s);
    expect(r.konzertBonus).toBe(10);
    expect(r.ruhe).toBe(55);
  });
});
