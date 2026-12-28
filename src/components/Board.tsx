import type { KeyboardEvent, RefObject } from 'react';
import {
  ALL_POS, BUILDINGS, CATS, CAT_IDS, SIZE, TERRAIN, key, same,
  type CatId, type Pos,
} from '../game/data';
import { buildingAt, inJetteLine, inZone, isEvent, terrainAt, type Link, type ScoreResult } from '../game/scoring';
import type { GameState } from '../game/state';
import { TileIcon } from './Icons';
import { PORTRAITS } from './portraits';

export interface BoardProps {
  state: GameState;
  view: GameState;
  score: ScoreResult;
  links: Link[];
  showLabels: boolean;
  validKeys: Set<number>;
  selected: Pos | null;
  firstSwap: Pos | null;
  activeCat: CatId | null;
  cascadeId: number | null;
  focusPos: Pos;
  tileRefs: RefObject<(HTMLButtonElement | null)[]>;
  onTileClick: (p: Pos) => void;
  onTileHover: (p: Pos | null) => void;
  onTileFocus: (p: Pos) => void;
  onGridKeyDown: (e: KeyboardEvent, p: Pos) => void;
}

const center = (p: Pos) => ({ x: ((p.x + 0.5) / SIZE) * 600, y: ((p.y + 0.5) / SIZE) * 600 });

interface Edge { a: Pos; b: Pos; kind: 'pos' | 'neg'; sp: number; ruhe: number }

function mergeLinks(links: Link[]): Edge[] {
  const m = new Map<string, Edge>();
  for (const l of links) {
    const [a, b] = key(l.from) < key(l.to) ? [l.from, l.to] : [l.to, l.from];
    const id = `${key(a)}-${key(b)}-${l.kind}`;
    const e = m.get(id) ?? { a, b, kind: l.kind, sp: 0, ruhe: 0 };
    if (l.label === 'Ruhe-Konflikt') e.ruhe += l.amount; else e.sp += l.amount;
    m.set(id, e);
  }
  return [...m.values()];
}

const fmt = (n: number) => String(Math.round(Math.abs(n) * 10) / 10).replace('.', ',');

export function Board(props: BoardProps) {
  const { state, view, score, links, showLabels, validKeys, selected, firstSwap, activeCat, cascadeId, focusPos, tileRefs } = props;
  const byKey = new Map(score.buildings.map((b) => [key(b.pos), b]));
  const conflict = new Set(score.conflict);
  const golden = new Set(view.golden);
  const sunRow = isEvent(view, 'sonnenstrahl', 'A') ? view.event.row : -1;
  const vacZone = isEvent(view, 'staubsauger', 'A') ? view.event.zone : null;
  const edges = mergeLinks(links);

  return (
    <div className="board-wrap" onPointerLeave={() => props.onTileHover(null)}>
      <div className="grid" role="group" aria-label="6×6 Katzenviertel-Spielfeld">
        {ALL_POS.map((p) => {
          const k = key(p);
          const terrain = terrainAt(view, p);
          const b = buildingAt(view, p);
          const orig = buildingAt(state, p);
          const isGhost = !!b && (!orig || orig.id !== b.id);
          const bs = byKey.get(k);
          const def = b ? BUILDINGS[b.type] : null;
          const catHere = CAT_IDS.find((c) => same(view.cats[c], p));
          const isSel = !!(selected && same(selected, p)) || !!(firstSwap && same(firstSwap, p));
          const classes = [
            'tile',
            (p.x + p.y) % 2 === 1 ? 'alt' : '',
            terrain ? 'terrain' : '',
            b ? 'built' : '',
            catHere && (b || terrain) ? 'has-cat' : '',
            inJetteLine(view, p) ? 'jette-line' : '',
            p.y === sunRow ? 'sun-row' : '',
            vacZone && inZone(vacZone, p) ? 'vac-zone' : '',
            conflict.has(k) ? 'conflict' : '',
            validKeys.has(k) ? 'valid' : '',
            isSel ? 'selected' : '',
            b && golden.has(b.id) ? 'golden' : '',
            b && cascadeId === b.id ? 'cascade-on' : '',
            isGhost ? 'ghost' : '',
          ].filter(Boolean).join(' ');

          const label = [
            `Feld ${p.x + 1},${p.y + 1}`,
            terrain ? TERRAIN[terrain].name : def ? def.name : 'Leer',
            bs ? `${Math.round(bs.sp)} SP` : '',
            catHere ? `mit ${CATS[catHere].name}` : '',
            conflict.has(k) ? 'Konflikt' : '',
          ].filter(Boolean).join(', ');

          return (
            <button
              key={k}
              ref={(el) => { tileRefs.current[k] = el; }}
              type="button"
              data-tile={k}
              className={classes}
              tabIndex={same(focusPos, p) ? 0 : -1}
              aria-label={label}
              aria-pressed={isSel}
              onClick={() => props.onTileClick(p)}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') props.onTileHover(p); }}
              onFocus={() => props.onTileFocus(p)}
              onKeyDown={(e) => props.onGridKeyDown(e, p)}
            >
              {terrain && (
                <>
                  <TileIcon id={terrain} className="tile-svg" />
                  <span className="tile-name">{TERRAIN[terrain].shortName}</span>
                </>
              )}
              {b && def && (
                <>
                  <TileIcon id={b.type} className="tile-svg" />
                  <span className="tile-name">{def.shortName}</span>
                </>
              )}
              {bs && (
                <span className={`tile-sp ${bs.blocked || bs.adjNeg < 0 ? 'neg' : bs.adjPos > 0 ? 'pos' : ''}`}>
                  {bs.blocked ? '0' : Math.round(bs.sp)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <svg className="svg-overlay" viewBox="0 0 600 600" aria-hidden="true">
        <defs>
          <pattern id="hatch45" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="10" stroke="#A82424" strokeWidth="3" strokeOpacity="0.35" />
          </pattern>
        </defs>
        {score.conflict.map((k) => (
          <rect key={k} className="hatch" x={(k % SIZE) * 100} y={Math.floor(k / SIZE) * 100} width="100" height="100" fill="url(#hatch45)" />
        ))}
        {edges.map((e, i) => {
          const a = center(e.a), b = center(e.b);
          const pos = e.kind === 'pos';
          const color = pos ? '#1B6937' : '#A82424';
          const off = pos ? -5 : 5;
          const horiz = a.y === b.y;
          const ox = horiz ? 0 : off, oy = horiz ? off : 0;
          const mx = (a.x + b.x) / 2 + ox * 2, my = (a.y + b.y) / 2 + oy * 2;
          const text = [e.sp ? `${pos ? '+' : '−'}${fmt(e.sp)}` : '', e.ruhe ? `−${fmt(e.ruhe)} %` : ''].filter(Boolean).join(' ');
          const w = text.length * 10 + 14;
          return (
            <g key={i} className={pos ? 'link-pos' : 'link-neg'}>
              <line
                x1={a.x + ox} y1={a.y + oy} x2={b.x + ox} y2={b.y + oy}
                stroke={color} strokeWidth={showLabels ? 3 : 2.5} strokeOpacity={showLabels ? 1 : 0.8}
                vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeDasharray={pos ? undefined : '5 4'}
              />
              {showLabels && (
                <>
                  <g className="delta-pill">
                    <rect x={mx - w / 2} y={my - 13} width={w} height={26} rx={13} fill="#FFFDF9" stroke={color} strokeWidth={2.5} />
                    <text x={mx} y={my + 6} textAnchor="middle" fontSize="17" fontWeight="800" fill={color}>{text}</text>
                  </g>
                </>
              )}
            </g>
          );
        })}
      </svg>

      <div className="cat-overlay" aria-hidden="true">
        {CAT_IDS.map((c) => {
          const pos = view.cats[c];
          const ghostCat = !same(pos, state.cats[c]);
          const pinned = !!(buildingAt(view, pos) || terrainAt(view, pos));
          return (
            <div
              key={c}
              className={`cat-token ${pinned ? 'pinned' : ''} ${ghostCat ? 'ghost-cat' : ''}`}
              style={{ left: `${(pos.x / SIZE) * 100}%`, top: `${(pos.y / SIZE) * 100}%` }}
            >
              <div className={`cat-badge cat-${c} ${activeCat === c ? 'active-cat' : ''}`}>
                <img src={PORTRAITS[c]} alt={CATS[c].name} data-cat={c} />
              </div>
              {c === 'mimi' && view.mimiShield && <span className="cat-shield">🛡️</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
