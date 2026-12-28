import { newRun, chooseEvent } from '../engine';
import { scoreBoard } from '../scoring';
import type { BuildingType, Choice, EventId, UpgradeId } from '../data';
import type { GameState } from '../state';

/** A clean day state: cats parked in the bottom-right corner, Jette on column 5. */
export function fixture(opts: { upgrades?: UpgradeId[]; event?: [EventId, Choice] } = {}): GameState {
  const s = newRun(1);
  s.terrain = { sonnenfenster: { x: 0, y: 0 }, hofbaum: { x: 4, y: 4 } };
  s.cats.mimi = { x: 5, y: 5, moves: 1, actives: 1 };
  s.cats.waldi = { x: 5, y: 3, moves: 1, actives: 1 };
  s.cats.jette = { x: 5, y: 0, moves: 1, actives: 1 };
  s.jetteAxis = 'col';
  s.upgrades = opts.upgrades ?? [];
  s.event = { id: 'paket', choice: 'B', row: 1, zone: { x: 0, y: 1 } };
  s.phase = 'day';
  s.leckerli = 20;
  if (opts.event) {
    s.event.id = opts.event[0];
    s.event.choice = null;
    s.phase = 'event';
    return chooseEvent(s, opts.event[1]);
  }
  return s;
}

export function put(s: GameState, type: BuildingType, x: number, y: number): GameState {
  s.buildings.push({ id: s.nextId++, type, x, y });
  return s;
}

export function at(s: GameState, x: number, y: number) {
  const b = scoreBoard(s).buildings.find((b) => b.pos.x === x && b.pos.y === y);
  if (!b) throw new Error(`no building at ${x},${y}`);
  return b;
}

export const partSum = (b: ReturnType<typeof at>, label: string) =>
  b.parts.filter((p) => p.label.startsWith(label)).reduce((a, p) => a + p.amount, 0);
