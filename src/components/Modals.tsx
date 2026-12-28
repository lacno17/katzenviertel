import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import {
  BUILDINGS, BUILDING_TYPES, CATS, CAT_IDS, EVENTS, TARGETS, TIER_LABEL, UPGRADES, targetForDay, weekday,
  type Choice, type UpgradeId,
} from '../game/data';
import { canChooseEvent, SKIP_BONUS } from '../game/engine';
import type { ScoreResult } from '../game/scoring';
import type { GameState } from '../game/state';
import { TileIcon } from './Icons';
import { PORTRAITS } from './portraits';

export const num = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');

function Modal({ id, children, onClose, wide }: { id: string; children: ReactNode; onClose?: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    (el?.querySelector<HTMLElement>('button:not(:disabled)') ?? el)?.focus({ preventScroll: true });
    return () => { prev?.focus?.({ preventScroll: true }); };
  }, []);
  const trap = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !ref.current) return;
    const items = [...ref.current.querySelectorAll<HTMLElement>('button:not(:disabled)')];
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  return (
    <div className="backdrop" onClick={onClose}>
      <div ref={ref} className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}
        onClick={(e) => e.stopPropagation()} onKeyDown={trap}>
        {children}
      </div>
    </div>
  );
}

export function EventModal({ state, onChoose }: { state: GameState; onChoose: (c: Choice) => void }) {
  const ev = EVENTS[state.event.id];
  const canB = canChooseEvent(state, 'B');
  const extra =
    ev.id === 'sonnenstrahl' ? `Goldene Zeile: Zeile ${state.event.row + 1} von oben`
    : ev.id === 'staubsauger' ? `Staubsauger-Zone: Spalte ${state.event.zone.x + 1}–${state.event.zone.x + 2}, Zeile ${state.event.zone.y + 1}–${state.event.zone.y + 2}`
    : null;

  return (
    <Modal id="ev-title">
      <div className="top-row">
        <span className="day-pill">Tag {state.day} ({weekday(state.day)}) · Ziel {targetForDay(state.day)} SP</span>
        <span className="stat-chip">🍬 {state.leckerli} L</span>
      </div>
      <h2 id="ev-title">{ev.icon} {ev.name}</h2>
      {state.day > 1 && state.lastIncome > 0 && (
        <div className="muted">Morgen-Einkommen gutgeschrieben: <strong>+{state.lastIncome} L</strong></div>
      )}
      {extra && <div className="banner"><span>{extra}</span></div>}
      <div className="choice-grid two">
        <button type="button" className="choice-card" onClick={() => onChoose('A')}>
          <strong>Option A</strong>
          <span>{ev.a}</span>
        </button>
        <button type="button" className="choice-card" disabled={!canB} onClick={() => onChoose('B')}>
          <strong>Option B {ev.bCost > 0 ? `(${ev.bCost} L)` : ''}</strong>
          <span>{ev.b}</span>
          {!canB && <span className="neg">Nicht genug Leckerli</span>}
        </button>
      </div>
    </Modal>
  );
}

export function EveningPanel({
  state, score, step, done, onSkip, onContinue,
}: {
  state: GameState; score: ScoreResult; step: number; done: boolean; onSkip: () => void; onContinue: () => void;
}) {
  const rec = state.history[state.history.length - 1];
  const shown = Math.min(step, score.buildings.length);
  const running = score.buildings.slice(0, shown).reduce((a, b) => a + b.sp, 0);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight; }, [shown]);

  return (
    <section className="panel evening" aria-labelledby="eve-title" aria-live="polite">
      <div className="panel-head">
        <h2 id="eve-title" className="panel-title">🌙 Abend-Kaskade · Tag {state.day} ({weekday(state.day)})</h2>
        <strong className="cascade-total">{done ? rec.sp : Math.round(running)} SP</strong>
      </div>
      <div className="cascade-list" ref={listRef}>
        {score.buildings.slice(0, shown).map((b) => (
          <div key={b.id} className="cascade-row">
            <span><TileIcon id={b.type} size={18} className="inline-icon" /> {BUILDINGS[b.type].name}
              <span className="muted"> {num(b.base)}{b.adjPos ? ` +${num(b.adjPos)}` : ''}{b.adjNeg ? ` −${num(-b.adjNeg)}` : ''}{b.mult !== 1 ? ` ×${num(b.mult)}` : ''}{b.jetteBonus ? ` +${num(b.jetteBonus)} Jette` : ''}</span>
            </span>
            <span className={b.blocked ? 'neg' : 'pos'}>{b.blocked ? '0 SP' : `+${num(b.sp)}`}</span>
          </div>
        ))}
        {score.buildings.length === 0 && <div className="muted">Noch keine Gebäude auf dem Hof.</div>}
        {done && score.eventInstantSp > 0 && <div className="cascade-row"><span>Event-Bonus</span><span className="pos">+{score.eventInstantSp}</span></div>}
        {done && score.sparbuchBonus > 0 && <div className="cascade-row"><span>Leckerli-Sparbuch</span><span className="pos">+{score.sparbuchBonus}</span></div>}
        {done && score.konzertBonus > 0 && <div className="cascade-row"><span>Dreier-Schnurr-Konzert</span><span className="pos">+{score.konzertBonus}</span></div>}
      </div>
      {done && (
        <div className="evening-result">
          <div>Zwischensumme <strong>{num(score.subtotal)} SP</strong> × Ruhe <strong>{num(score.ruhe)} %</strong> ({score.ruheLabel}, ×{num(score.ruheMultiplier)})</div>
          <div className="top-row">
            <strong className="result-big">{rec.sp} / {rec.target} SP</strong>
            <span className={rec.hit ? 'pos' : 'neg'}>
              {rec.perfect ? '✨ Perfekter Tag (+2 L morgen!)' : rec.hit ? '✓ Ziel erreicht' : '−1 Pfoten-Herz'}
            </span>
          </div>
        </div>
      )}
      {done
        ? <button type="button" className="btn-primary" onClick={onContinue}>Weiter</button>
        : <button type="button" onClick={onSkip}>Animation überspringen</button>}
    </section>
  );
}

export function DraftModal({ state, onPick }: { state: GameState; onPick: (id: UpgradeId | null) => void }) {
  return (
    <Modal id="draft-title" wide>
      <h2 id="draft-title">🎴 Abend-Draft · Wähle 1 Upgrade</h2>
      <div className="choice-grid three">
        {state.draft.map((id) => {
          const u = UPGRADES[id];
          return (
            <button key={id} type="button" className={`choice-card draft-${u.tier}`} onClick={() => onPick(id)}>
              <span className={`tier-badge tier-${u.tier}`}>{TIER_LABEL[u.tier]} · {u.archetype}</span>
              <strong>{u.name}</strong>
              <span>{u.text}</span>
            </button>
          );
        })}
      </div>
      <button type="button" onClick={() => onPick(null)}>Überspringen (+{SKIP_BONUS} L)</button>
    </Modal>
  );
}

export function RulesModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal id="rules-title" onClose={onClose} wide>
      <div className="top-row">
        <h2 id="rules-title">📖 Regeln &amp; Übersicht</h2>
        <button type="button" onClick={onClose} aria-label="Schließen">✕</button>
      </div>
      <p className="flush">
        Baue über 7 Tage (Mo–So, danach Endlosmodus mit +35 SP Ziel pro Tag) dein gemütliches 6×6-Katzenviertel.
        Jeden Abend zählt das <strong>gesamte Board</strong>. Tagesziele: {TARGETS.join(' · ')} SP.
      </p>
      <h3>Ressourcen</h3>
      <ul className="rules-list">
        <li><strong>Schnurrpunkte (SP):</strong> Dein Tages-Score. Verfehlst du das Ziel, verlierst du 1 von 2 Pfoten-Herzen. Ab 130 % gibt es einen Perfekten Tag (+2 L am nächsten Morgen).</li>
        <li><strong>Leckerli (L):</strong> Start 8 L, ab Tag 2 jeden Morgen +6 L plus Gebäude-Einkommen. Erster Reroll gratis, danach 2 L. Kein Gebäude kostet weniger als 2 L.</li>
        <li><strong>Ruhe:</strong> Basis 50 %. Ab 75 % Tiefenentspannt (×1,5 SP), 40–74 % Gemütlich (×1,0), unter 40 % Unruhig (×0,75).</li>
      </ul>

      <h3>Die 3 Katzen</h3>
      <p className="flush muted">Katzen sitzen über dem Grid, blockieren keine Baufelder und dürfen auf jedes Feld außer auf eine andere Katze.</p>
      {CAT_IDS.map((c) => (
        <div key={c} className="rule-cat">
          <img src={PORTRAITS[c]} alt={CATS[c].name} />
          <div>
            <strong className="amber">{CATS[c].name}</strong> <span className="muted">({CATS[c].role})</span><br />
            <span><strong>Passiv ({CATS[c].passiveName}):</strong> {CATS[c].passive}</span><br />
            <span><strong>Aktiv ({CATS[c].activeName}):</strong> {CATS[c].active}</span>
          </div>
        </div>
      ))}

      <h3>Die 9 Gebäude</h3>
      <div className="rules-buildings">
        {BUILDING_TYPES.map((t) => {
          const b = BUILDINGS[t];
          return (
            <div key={t} className="rule-building">
              <div><strong><TileIcon id={t} size={22} className="inline-icon" /> {b.name}</strong> <span className="muted">{b.tags.map((x) => `[${x}]`).join(' ')}</span></div>
              <div className="muted">{b.cost} L · +{b.baseSp} SP{b.baseRuhe ? `, ${b.baseRuhe > 0 ? '+' : '−'}${Math.abs(b.baseRuhe)} % Ruhe` : ''}{b.income ? `, +${b.income} L/Tag` : ''}</div>
              <div className="pos">+ {b.positive}</div>
              <div className="neg">− {b.negative}</div>
            </div>
          );
        })}
      </div>

      <h3>Steuerung &amp; Grenzen</h3>
      <p className="flush small">
        <strong>Touch/Maus:</strong> Karte oder Katze wählen → 1. Tap für Vorschau → 2. Tap oder Button zum Bestätigen.<br />
        <strong>Tastatur:</strong> Pfeiltasten im Grid, <kbd>Enter</kbd>/<kbd>Leertaste</kbd> wählen/bestätigen, <kbd>1</kbd>–<kbd>3</kbd> Bau-Karten,
        <kbd>M</kbd>/<kbd>W</kbd>/<kbd>J</kbd> Katzen bewegen, <kbd>Umschalt</kbd>+<kbd>M</kbd>/<kbd>W</kbd>/<kbd>J</kbd> Aktiv-Fähigkeit,
        <kbd>X</kbd> Jettes Achse, <kbd>R</kbd> Reroll, <kbd>Z</kbd> Undo, <kbd>E</kbd> Abend auswerten, <kbd>H</kbd> Regeln, <kbd>S</kbd> Ton, <kbd>Esc</kbd> Abbrechen.<br />
        <strong>Grenzen:</strong> Gleicher Nachbar-Bonus max. 3× · Gebäude-Multiplikator max. ×2,0 · Ruhe-Konflikt nur 1× pro Paar · 1 Undo pro Tag, Rerolls sind nicht rückgängig zu machen.
      </p>
    </Modal>
  );
}
