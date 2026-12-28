import type { BuildingType, CatId, Choice, EventId, Pos, Terrain, UpgradeId } from './data';

export interface Building extends Pos { id: number; type: BuildingType }
export interface CatState extends Pos { moves: number; actives: number }
export interface DayEvent { id: EventId; choice: Choice | null; row: number; zone: Pos }

export type Phase = 'event' | 'day' | 'evening' | 'draft' | 'victory' | 'gameover';

export interface DayRecord { day: number; sp: number; target: number; ruhe: number; perfect: boolean; hit: boolean }

export interface GameState {
  version: 1;
  seed: number;
  runId: string;
  rng: number;
  day: number;
  phase: Phase;
  leckerli: number;
  hearts: number;
  terrain: Record<Terrain, Pos>;
  buildings: Building[];
  nextId: number;
  cats: Record<CatId, CatState>;
  jetteAxis: 'row' | 'col';
  jetteLastMoveDay: number;
  shop: BuildingType[];
  rerolls: number;
  event: DayEvent;
  usedEvents: EventId[];
  mimiShield: boolean;
  golden: number[];
  freeKartons: number;
  rabattUsed: boolean;
  undoLeft: number;
  undo: GameState | null;
  upgrades: UpgradeId[];
  draft: UpgradeId[];
  pity: number;
  pendingBonus: number;
  lastIncome: number;
  history: DayRecord[];
  endless: boolean;
  won: boolean;
}
