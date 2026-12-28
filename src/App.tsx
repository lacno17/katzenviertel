import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as RKeyboardEvent } from 'react';
import { sound } from './audio/sound';
import { Board } from './components/Board';
import { MoonIcon, TileIcon } from './components/Icons';
import { DraftModal, EveningPanel, EventModal, RulesModal, num } from './components/Modals';
import { PORTRAITS } from './components/portraits';
import { EndScreen, StartScreen } from './components/Screens';
import { buildComment, catComment, eveningComment, type Comment } from './components/lines';
import {
  ALL_POS, BUILDINGS, CATS, CAT_IDS, EVENTS, SIZE, TERRAIN, UPGRADES, key, same, targetForDay, weekday,
  type CatId, type Choice, type Pos, type UpgradeId,
} from './game/data';
import {
  applyAction, autoPlaceKartons, buildCost, canAfford, canApply, canUndo, canUseActive, chooseEvent,
  continueFromEvening, endDay, eveningScore, freeTiles, isPerfect, livePreview, newRun, pickUpgrade,
  reroll, rerollCost, startEndless, toggleJetteAxis, undo, type Action,
} from './game/engine';
import { buildingAt, has, tagsOf, terrainAt } from './game/scoring';
import type { GameState } from './game/state';
import {
  clearRun, loadRun, loadScores, loadSettings, recordRun, saveRun, saveScores, saveSettings,
  type Highscores, type KeyValueStore, type Settings,
} from './game/storage';

type Mode =
  | { kind: 'idle' }
  | { kind: 'build'; slot: number; pos: Pos | null }
  | { kind: 'freeKarton'; pos: Pos | null }
  | { kind: 'move'; cat: CatId; pos: Pos | null }
  | { kind: 'mimi'; pos: Pos | null; option: Choice }
  | { kind: 'waldi'; pos: Pos | null }
  | { kind: 'jette'; a: Pos | null; b: Pos | null };

const memory = new Map<string, string>();
const fallbackStore: KeyValueStore = {
  getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v), removeItem: (k) => void memory.delete(k),
};
function store(): KeyValueStore {
  try { return window.localStorage; } catch { return fallbackStore; }
}
const makeSeed = () => (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
const IDLE: Mode = { kind: 'idle' };

function modeToAction(m: Mode, override?: Pos | null): Action | null {
  switch (m.kind) {
    case 'build': { const pos = m.pos ?? override; return pos ? { kind: 'build', slot: m.slot, pos } : null; }
    case 'freeKarton': { const pos = m.pos ?? override; return pos ? { kind: 'freeKarton', pos } : null; }
    case 'move': { const pos = m.pos ?? override; return pos ? { kind: 'move', cat: m.cat, pos } : null; }
    case 'mimi': { const pos = m.pos ?? override; return pos ? { kind: 'mimi', pos, option: m.option } : null; }
    case 'waldi': { const pos = m.pos ?? override; return pos ? { kind: 'waldi', pos } : null; }
    case 'jette': { const b = m.b ?? override; return m.a && b ? { kind: 'jette', a: m.a, b } : null; }
    default: return null;
  }
}

const activeMode = (c: CatId): Mode =>
  c === 'mimi' ? { kind: 'mimi', pos: null, option: 'A' } : c === 'waldi' ? { kind: 'waldi', pos: null } : { kind: 'jette', a: null, b: null };

const signed = (n: number) => (n >= 0 ? `+${num(n)}` : `−${num(-n)}`);

export default function App() {
  const [state, setState] = useState<GameState | null>(() => loadRun(store()));
  const [scores, setScores] = useState<Highscores>(() => loadScores(store()));
  const [settings, setSettings] = useState<Settings>(() => loadSettings(store()));
  const [mode, setMode] = useState<Mode>(() => (state && state.freeKartons > 0 ? { kind: 'freeKarton', pos: null } : IDLE));
  const [dockTab, setDockTab] = useState<'build' | 'cats'>('build');
  const [hoverPos, setHoverPos] = useState<Pos | null>(null);
  const [focusPos, setFocusPos] = useState<Pos>({ x: 0, y: 0 });
  const [inspect, setInspect] = useState<Pos | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const [comment, setComment] = useState<Comment>({ cat: 'mimi', text: 'Willkommen im Katzenviertel! Lass uns bauen.' });
  const [cascadeStep, setCascadeStep] = useState(0);
  const [cascadeDone, setCascadeDone] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const tileRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const cascadeTimer = useRef<number | null>(null);

  const [sysReduced, setSysReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setSysReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const reducedMotion = settings.reducedMotion ?? sysReduced;

  useEffect(() => { sound.setMuted(settings.muted); saveSettings(store(), settings); }, [settings]);
  useEffect(() => { document.documentElement.classList.toggle('motion-on', settings.reducedMotion === false); }, [settings.reducedMotion]);

  useEffect(() => {
    const unlock = () => sound.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  }, []);

  useEffect(() => {
    if (!state) return;
    if (state.phase === 'victory' || state.phase === 'gameover' || (state.endless && state.phase === 'evening')) {
      const next = recordRun(loadScores(store()), state, state.runId, Date.now());
      saveScores(store(), next);
      setScores(next);
    }
    if (state.phase === 'gameover') clearRun(store());
    else saveRun(store(), state);
  }, [state]);

  const baseScore = useMemo(() => {
    if (!state) return null;
    return state.phase === 'evening' ? eveningScore(state) : livePreview(state);
  }, [state]);

  const finishCascade = useCallback((s: GameState) => {
    if (cascadeTimer.current !== null) { window.clearInterval(cascadeTimer.current); cascadeTimer.current = null; }
    const r = eveningScore(s);
    setCascadeStep(r.buildings.length);
    setCascadeDone(true);
    const rec = s.history[s.history.length - 1];
    sound.finish(rec?.hit ?? true);
    if (r.ruheLabel === 'Tiefenentspannt') sound.purr();
  }, []);

  const phase = state?.phase;
  const day = state?.day;
  useEffect(() => {
    if (!state || phase !== 'evening') return;
    const total = eveningScore(state).buildings.length;
    if (reducedMotion || total === 0) { finishCascade(state); return; }
    setCascadeStep(0);
    setCascadeDone(false);
    let i = 0;
    const delay = Math.max(90, Math.min(260, 3000 / total));
    cascadeTimer.current = window.setInterval(() => {
      i++;
      if (i <= total) { sound.cascade(i - 1); setCascadeStep(i); }
      else finishCascade(state);
    }, delay);
    return () => { if (cascadeTimer.current !== null) { window.clearInterval(cascadeTimer.current); cascadeTimer.current = null; } };
  }, [phase, day, reducedMotion, finishCascade]);

  const previewAction = useMemo<Action | null>(() => {
    if (!state || state.phase !== 'day') return null;
    const a = modeToAction(mode, hoverPos);
    return a && canApply(state, a) ? a : null;
  }, [state, mode, hoverPos]);

  const view = useMemo(() => (state && previewAction ? applyAction(state, previewAction) : state), [state, previewAction]);
  const previewScore = useMemo(
    () => (state && previewAction ? livePreview(state, previewAction) : baseScore),
    [state, previewAction, baseScore],
  );

  const validKeys = useMemo(() => {
    const out = new Set<number>();
    if (!state || state.phase !== 'day' || mode.kind === 'idle') return out;
    for (const p of ALL_POS) {
      let ok: boolean;
      if (mode.kind === 'jette' && !mode.a) ok = !!buildingAt(state, p);
      else {
        const m = (mode.kind === 'jette' ? { ...mode, b: p } : { ...mode, pos: p }) as Mode;
        const a = modeToAction(m);
        ok = !!a && canApply(state, a);
      }
      if (ok) out.add(key(p));
    }
    return out;
  }, [state, mode]);

  const select = (m: Mode) => { sound.select(); setInspect(null); setHoverPos(null); setMode(m); };

  const commit = useCallback((action: Action) => {
    if (!state || !canApply(state, action)) return;
    const next = applyAction(state, action);
    const sc = livePreview(next);
    setState(next);
    setMode(next.freeKartons > 0 ? { kind: 'freeKarton', pos: null } : IDLE);
    setHoverPos(null);
    if (action.kind === 'build') {
      sound.place();
      setComment(buildComment(next, state.shop[action.slot], action.pos, sc));
    } else if (action.kind === 'freeKarton') {
      sound.place();
      setComment(buildComment(next, 'kartonburg', action.pos, sc));
    } else if (action.kind === 'move') {
      sound.cat();
      setComment(catComment(next, action.cat, false, sc));
    } else {
      sound.active();
      setComment(catComment(next, action.kind, true, sc));
    }
    if (sc.ruheLabel === 'Tiefenentspannt' && baseScore?.ruheLabel !== 'Tiefenentspannt') sound.purr();
  }, [state, baseScore]);

  const handleTileClick = useCallback((p: Pos) => {
    if (!state || state.phase !== 'day') return;
    if (mode.kind === 'idle') {
      if (same(state.cats.jette, p) && !has(state, 'doppel')) {
        sound.select();
        const next = toggleJetteAxis(state);
        setState(next);
        setComment({ cat: 'jette', text: next.jetteAxis === 'row' ? 'Revier-Kommando jetzt quer über die Zeile.' : 'Revier-Kommando jetzt längs über die Spalte.' });
      }
      setInspect(inspect && same(inspect, p) ? null : p);
      return;
    }
    if (mode.kind === 'jette') {
      if (!mode.a) {
        if (buildingAt(state, p)) { sound.select(); setMode({ kind: 'jette', a: p, b: null }); }
        return;
      }
      if (same(mode.a, p)) { setMode({ kind: 'jette', a: null, b: null }); return; }
      if (mode.b && same(mode.b, p)) { commit({ kind: 'jette', a: mode.a, b: mode.b }); return; }
      if (buildingAt(state, p)) { sound.select(); setMode({ kind: 'jette', a: mode.a, b: p }); }
      return;
    }
    const next = { ...mode, pos: p } as Mode;
    const action = modeToAction(next);
    if (!action || !canApply(state, action)) return;
    if (mode.pos && same(mode.pos, p)) { commit(action); return; }
    sound.select();
    setMode(next);
  }, [state, mode, commit, inspect]);

  const startNewRun = () => {
    sound.unlock();
    const seed = makeSeed();
    setState(newRun(seed, `run-${Date.now()}-${seed}`));
    setMode(IDLE);
    setInspect(null);
    setMenuOpen(false);
    setEventOpen(false);
    setComment({ cat: 'mimi', text: 'Neuer Hof! Was bringt der Morgen?' });
  };

  const handleChooseEvent = (c: Choice) => {
    if (!state) return;
    const next = chooseEvent(state, c);
    setState(next);
    setMode(next.freeKartons > 0 ? { kind: 'freeKarton', pos: null } : IDLE);
    sound.select();
  };

  const handleEndDay = () => {
    if (!state || state.phase !== 'day') return;
    if (state.freeKartons > 0 && freeTiles(state).length > 0) {
      sound.place();
      setState(autoPlaceKartons(state));
      setMode(IDLE);
      setComment({ cat: 'jette', text: 'Die restlichen Kartons hab ich schon verteilt.' });
      return;
    }
    const next = endDay(state);
    setCascadeStep(0);
    setCascadeDone(false);
    setState(next);
    setMode(IDLE);
    setInspect(null);
    setEventOpen(false);
    setComment(eveningComment(eveningScore(next), next.history[next.history.length - 1].hit));
  };

  const handleUndo = () => {
    if (!state || !canUndo(state)) return;
    sound.undo();
    const prev = undo(state);
    setState(prev);
    setMode(prev.freeKartons > 0 ? { kind: 'freeKarton', pos: null } : IDLE);
    setComment({ cat: 'jette', text: 'Zug zurückgenommen. Neu überlegen.' });
  };

  const handleReroll = () => {
    if (!state) return;
    const next = reroll(state);
    if (next === state) return;
    sound.select();
    setState(next);
    setMode(IDLE);
  };

  const toggleMute = () => { sound.unlock(); setSettings((s) => ({ ...s, muted: !s.muted })); };

  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keyHandler.current = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') {
      if (rulesOpen) setRulesOpen(false);
      else if (eventOpen) setEventOpen(false);
      else if (menuOpen) setMenuOpen(false);
      else { setMode(IDLE); setInspect(null); setHoverPos(null); }
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 'h' || e.key === '?') { e.preventDefault(); setRulesOpen((o) => !o); return; }
    if (k === 's') { e.preventDefault(); toggleMute(); return; }
    if (!state || state.phase !== 'day' || rulesOpen) return;
    const catKeys: Record<string, CatId> = { m: 'mimi', w: 'waldi', j: 'jette' };
    if (k === 'z') { e.preventDefault(); handleUndo(); }
    else if (k === 'e') { e.preventDefault(); handleEndDay(); }
    else if (k === 'r') { e.preventDefault(); handleReroll(); }
    else if (k === 'x') { e.preventDefault(); setState(toggleJetteAxis(state)); }
    else if (k === '1' || k === '2' || k === '3') {
      const slot = Number(k) - 1;
      const t = state.shop[slot];
      if (t && canAfford(state, t)) { setDockTab('build'); select({ kind: 'build', slot, pos: null }); }
    } else if (catKeys[k]) {
      const c = catKeys[k];
      setDockTab('cats');
      if (e.shiftKey) { if (canUseActive(state, c)) select(activeMode(c)); }
      else if (state.cats[c].moves > 0) select({ kind: 'move', cat: c, pos: null });
      else if (canUseActive(state, c)) select(activeMode(c));
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandler.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onGridKeyDown = (e: RKeyboardEvent, p: Pos) => {
    const dir: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    const d = dir[e.key];
    if (d) {
      e.preventDefault();
      const np = { x: (p.x + d[0] + SIZE) % SIZE, y: (p.y + d[1] + SIZE) % SIZE };
      setFocusPos(np);
      if (mode.kind !== 'idle') setHoverPos(np);
      tileRefs.current[key(np)]?.focus();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleTileClick(p);
    }
  };

  const rootClass = reducedMotion ? 'reduced-motion' : '';

  if (!state) {
    return (
      <div className={rootClass}>
        <StartScreen scores={scores} onStart={startNewRun} onRules={() => setRulesOpen(true)} />
        {rulesOpen && <RulesModal onClose={() => setRulesOpen(false)} />}
      </div>
    );
  }

  if (state.phase === 'victory' || state.phase === 'gameover') {
    return (
      <div className={rootClass}>
        <EndScreen
          state={state} scores={scores}
          onEndless={() => { setState(startEndless(state)); setMode(IDLE); }}
          onRestart={startNewRun}
        />
        {rulesOpen && <RulesModal onClose={() => setRulesOpen(false)} />}
      </div>
    );
  }

  const curScore = baseScore!;
  const shownScore = previewScore ?? curScore;
  const viewState = view ?? state;
  const target = targetForDay(state.day);
  const deltaSp = shownScore.finalSp - curScore.finalSp;
  const deltaRuhe = shownScore.ruhe - curScore.ruhe;
  const confirmedAction = modeToAction(mode);
  const selectedPos = mode.kind === 'jette' ? mode.b : mode.kind === 'idle' ? inspect : mode.pos;

  let focusTiles: Pos[] = [];
  if (previewAction) focusTiles = previewAction.kind === 'jette' ? [previewAction.a, previewAction.b] : [previewAction.pos];
  else if (inspect) focusTiles = [inspect];
  else if (hoverPos && (buildingAt(state, hoverPos) || terrainAt(state, hoverPos))) focusTiles = [hoverPos];
  const visibleLinks = focusTiles.length
    ? shownScore.links.filter((l) => focusTiles.some((f) => same(l.from, f) || same(l.to, f)))
    : shownScore.links;

  const waldiOnEmpty = !buildingAt(state, state.cats.waldi);
  const activeCat: CatId | null =
    mode.kind === 'move' ? mode.cat : mode.kind === 'mimi' || mode.kind === 'waldi' || mode.kind === 'jette' ? mode.kind : null;
  const cascadeBuildingId =
    state.phase === 'evening' && !reducedMotion && !cascadeDone && cascadeStep > 0 && cascadeStep <= curScore.buildings.length
      ? curScore.buildings[cascadeStep - 1].id : null;

  const mimiLoot = has(state, 'schatzkarte') ? 5 : 3;
  const confirmLabel = (() => {
    if (!confirmedAction) return 'Platzieren';
    switch (confirmedAction.kind) {
      case 'build': return `Platzieren (−${buildCost(state, state.shop[confirmedAction.slot], confirmedAction.pos).cost} L)`;
      case 'freeKarton': return 'Platzieren (gratis)';
      case 'move': return `${CATS[confirmedAction.cat].name} hinsetzen`;
      case 'mimi': return confirmedAction.option === 'A' ? `Pfoten-Fund (+${mimiLoot} L)` : 'Kartonburg platzieren';
      case 'waldi': return 'Vergolden (+2 L)';
      case 'jette': return 'Tauschen';
    }
  })();

  const modeHint = (() => {
    switch (mode.kind) {
      case 'build': return `${BUILDINGS[state.shop[mode.slot]].name}: Feld antippen`;
      case 'freeKarton': return 'Gratis-Kartonburg: Feld antippen';
      case 'move': return `${CATS[mode.cat].name} bewegen: Zielfeld antippen`;
      case 'mimi': return 'Mimis Pfoten-Fund: freies Feld antippen';
      case 'waldi': return 'Genießer-Nickerchen: Gebäude antippen';
      case 'jette': return mode.a ? 'Chef-Umplanung: 2. Gebäude antippen' : 'Chef-Umplanung: 1. Gebäude antippen';
      default: return '';
    }
  })();

  const infoPos = inspect ?? (previewAction ? (previewAction.kind === 'jette' ? previewAction.b : previewAction.pos) : null);
  const inspected = infoPos ? buildingAt(viewState, infoPos) : undefined;
  const inspectedScore = infoPos ? shownScore.buildings.find((b) => same(b.pos, infoPos)) : undefined;
  const inspectedTerrain = infoPos ? terrainAt(viewState, infoPos) : null;
  const inspectedRuheLinks = infoPos ? shownScore.links.filter((l) => l.label === 'Ruhe-Konflikt' && (same(l.from, infoPos) || same(l.to, infoPos))) : [];
  const activeRuheParts = shownScore.ruheParts.filter((r) => r.amount !== 0);

  const rrCost = rerollCost(state);
  const spPct = Math.min(100, (shownScore.finalSp / target) * 100);
  const ev = EVENTS[state.event.id];
  const canPlaceFree = state.freeKartons > 0 && freeTiles(state).length > 0;

  return (
    <div className={`app game ${rootClass}`}>
      <header className="topbar">
        <div className="top-row">
          <div className="brand">
            <span className="brand-name">🐾 Katzenviertel</span>
            <span className="day-pill" data-testid="day">Tag {state.day} ({weekday(state.day)}){state.endless ? ' ∞' : ''}</span>
            {state.event.choice && (
              <button
                type="button" className="event-chip"
                onClick={() => setEventOpen((o) => !o)}
                aria-expanded={eventOpen}
                title={`${ev.name} (Option ${state.event.choice})`}
              >
                <span aria-hidden="true">{ev.icon}</span>
                <span className="event-chip-name">{ev.name}</span>
              </button>
            )}
          </div>
          <div className="icon-group">
            <button type="button" className="icon-btn" onClick={() => setRulesOpen(true)} aria-label="Hilfe und Regeln" title="Hilfe / Regeln (H)">📖<span className="lbl-wide"> Regeln</span></button>
            <button
              type="button" className="icon-btn"
              onClick={() => setSettings((s) => ({ ...s, reducedMotion: !(s.reducedMotion ?? sysReduced) }))}
              aria-pressed={reducedMotion}
              aria-label="Animationen reduzieren"
              title="Animationen reduzieren"
            >{reducedMotion ? '⏸' : '✨'}</button>
            <button
              type="button" className="icon-btn mute-btn"
              onClick={toggleMute}
              aria-pressed={settings.muted}
              aria-label={settings.muted ? 'Ton einschalten' : 'Ton stummschalten'}
              title="Ton an/aus (S)"
            >{settings.muted ? '🔇' : '🔊'}<span className="lbl-wide">{settings.muted ? ' Stumm' : ' Ton'}</span></button>
            <button type="button" className="icon-btn" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-label="Menü">☰</button>
          </div>
        </div>

        {eventOpen && state.event.choice && (
          <div className="event-detail small">
            <strong>{ev.icon} {ev.name} (Option {state.event.choice}):</strong> {state.event.choice === 'A' ? ev.a : ev.b}
          </div>
        )}
        {menuOpen && (
          <div className="actions-row">
            <button type="button" onClick={startNewRun}>Neuen Run starten</button>
            <button type="button" onClick={() => setMenuOpen(false)}>Schließen</button>
          </div>
        )}

        <div className="stats">
          <div className="meter">
            <div className="meter-head">
              <span data-testid="sp">
                SP {curScore.finalSp}
                {previewAction && <span className={deltaSp >= 0 ? 'pos' : 'neg'}> → {shownScore.finalSp}</span>} / {target}
              </span>
              <span className={shownScore.finalSp >= target ? 'pos' : 'muted'}>
                {isPerfect(shownScore.finalSp, target) ? '✨ Perfekt' : shownScore.finalSp >= target ? '✓ Ziel' : `noch ${target - shownScore.finalSp}`}
              </span>
            </div>
            <div className="bar"><div className={`bar-fill sp ${shownScore.finalSp >= target ? 'ok' : ''}`} style={{ width: `${spPct}%` }} /></div>
          </div>

          <div className="meter">
            <div className="meter-head">
              <span>
                Ruhe {num(curScore.ruhe)} %
                {previewAction && deltaRuhe !== 0 && <span className={deltaRuhe > 0 ? 'pos' : 'neg'}> → {num(shownScore.ruhe)} %</span>}
              </span>
              <span className={shownScore.ruheMultiplier > 1 ? 'pos' : shownScore.ruheMultiplier < 1 ? 'neg' : 'muted'}>
                {shownScore.ruheLabel} ×{num(shownScore.ruheMultiplier)}
              </span>
            </div>
            <div className="bar">
              <div className={`bar-fill ${shownScore.ruhe >= shownScore.threshold ? 'ok' : shownScore.ruhe < 40 ? 'low' : ''}`} style={{ width: `${shownScore.ruhe}%` }} />
              <div className="bar-mark" style={{ left: `${shownScore.threshold}%` }} />
            </div>
          </div>

          <div className="chips">
            <span className="stat-chip" aria-label={`${state.leckerli} Leckerli`} data-testid="leckerli">🍬 {state.leckerli} L</span>
            <span className="stat-chip hearts" aria-label={`${state.hearts} Pfoten-Herzen`}>
              {[0, 1].map((i) => <span key={i} className={i < state.hearts ? 'heart' : 'heart lost'}>♥</span>)}
            </span>
          </div>
        </div>

        {state.upgrades.length > 0 && (
          <div className="upgrades-strip" aria-label="Aktive Upgrades">
            {state.upgrades.map((u) => (
              <span key={u} className="upg-pill" title={UPGRADES[u].text}>✨ {UPGRADES[u].name}</span>
            ))}
          </div>
        )}
      </header>

      <main className="workspace">
        <div className="board-col">
          <div className="speech" role="status" aria-live="polite">
            <img src={PORTRAITS[comment.cat]} alt={CATS[comment.cat].name} />
            <div className="speech-text"><strong>{CATS[comment.cat].name}:</strong> „{comment.text}“</div>
          </div>

          <Board
            state={state}
            view={viewState}
            score={shownScore}
            links={visibleLinks}
            showLabels={focusTiles.length > 0}
            validKeys={validKeys}
            selected={selectedPos}
            firstSwap={mode.kind === 'jette' ? mode.a : null}
            activeCat={activeCat}
            cascadeId={cascadeBuildingId}
            focusPos={focusPos}
            tileRefs={tileRefs}
            onTileClick={handleTileClick}
            onTileHover={setHoverPos}
            onTileFocus={setFocusPos}
            onGridKeyDown={onGridKeyDown}
          />

          {infoPos && (inspected || inspectedTerrain) && (
            <div className="panel inspect" data-testid="inspect">
              {inspected && inspectedScore ? (
                <>
                  <div className="inspect-line">
                    <TileIcon id={inspected.type} size={20} className="inline-icon" />
                    <strong>{BUILDINGS[inspected.type].name}:</strong>{' '}
                    <span>{num(BUILDINGS[inspected.type].baseSp)} Basis</span>
                    {inspectedScore.baseParts.map((p, i) => <span key={i} className="pos"> +{num(p.amount)} {p.label}</span>)}
                    {inspectedScore.parts.map((p, i) => <span key={i} className={p.amount > 0 ? 'pos' : 'neg'}> {signed(p.amount)} {p.label}</span>)}
                    {inspectedScore.multParts.map((p, i) => <span key={i}> ×{num(p.amount)} {p.label}</span>)}
                    {inspectedScore.multParts.reduce((a, p) => a * p.amount, 1) > inspectedScore.mult && <span> (max. ×2)</span>}
                    {inspectedScore.jetteBonus > 0 && <span className="teal"> +{num(inspectedScore.jetteBonus)} Jette</span>}
                    {' = '}<strong>{inspectedScore.blocked ? '0' : num(inspectedScore.sp)} SP</strong>
                    {inspectedScore.ruhe !== 0 && <span className={inspectedScore.ruhe > 0 ? 'pos' : 'neg'}> · {signed(inspectedScore.ruhe)} % Ruhe</span>}
                    {inspectedRuheLinks.map((l, i) => <span key={i} className="neg"> · {signed(l.amount)} % Konflikt</span>)}
                  </div>
                  <div className="small muted" data-testid="ruhe-parts">
                    Board-Ruhe ({num(shownScore.ruhe)} %): {activeRuheParts.map((r) => `${r.label} ${r.label === 'Basis' ? num(r.amount) : signed(r.amount)} %`).join(' · ')}
                  </div>
                </>
              ) : inspectedTerrain && (
                <div className="inspect-line">
                  <TileIcon id={inspectedTerrain} size={20} className="inline-icon" />
                  <strong>{TERRAIN[inspectedTerrain].name}:</strong> Nicht bebaubar. Sonnenplätze daneben erhalten +5 SP.
                </div>
              )}
            </div>
          )}

          <div className="legend small muted">
            <span className="pos">━ + Synergie</span>
            <span className="neg">┅ − Konflikt</span>
            <span className="teal">▢ Jettes Revier</span>
          </div>
        </div>

        <aside className="dock" aria-label="Steuerung">
          {state.phase === 'evening' ? (
            <EveningPanel
              state={state} score={curScore} step={cascadeStep} done={cascadeDone}
              onSkip={() => finishCascade(state)}
              onContinue={() => setState(continueFromEvening(state))}
            />
          ) : (
            <>
              {canPlaceFree && (
                <div className="banner">
                  <span>📦 Noch <strong>{state.freeKartons}</strong> Gratis-Kartonburg{state.freeKartons > 1 ? 'en' : ''}</span>
                  <div className="confirm-actions">
                    {mode.kind !== 'freeKarton' && <button type="button" onClick={() => select({ kind: 'freeKarton', pos: null })}>Setzen</button>}
                    <button type="button" className="btn-primary" onClick={() => { sound.place(); setState(autoPlaceKartons(state)); setMode(IDLE); }}>Auto-Place</button>
                  </div>
                </div>
              )}

              {mode.kind !== 'idle' && (
                <div className="confirm-bar">
                  <div className="confirm-text">
                    <strong>{modeHint}</strong>
                    {previewAction && (
                      <span className={deltaSp >= 0 ? 'pos' : 'neg'}> {signed(deltaSp)} SP</span>
                    )}
                  </div>
                  {mode.kind === 'mimi' && (
                    <div className="confirm-actions" role="group" aria-label="Pfoten-Fund Auswahl">
                      <button type="button" aria-pressed={mode.option === 'A'} className={mode.option === 'A' ? 'btn-gold' : ''} onClick={() => setMode({ ...mode, option: 'A' })}>A: +{mimiLoot} L</button>
                      <button type="button" aria-pressed={mode.option === 'B'} className={mode.option === 'B' ? 'btn-gold' : ''} onClick={() => setMode({ ...mode, option: 'B' })}>B: Kartonburg</button>
                    </div>
                  )}
                  <div className="confirm-actions">
                    <button type="button" className="btn-primary" data-testid="confirm" disabled={!confirmedAction} onClick={() => confirmedAction && commit(confirmedAction)}>{confirmLabel}</button>
                    <button type="button" onClick={() => { setMode(IDLE); setHoverPos(null); }}>Abbrechen</button>
                  </div>
                </div>
              )}

              <div className="mobile-tabs" role="tablist" aria-label="Aktionsbereich">
                <button type="button" role="tab" aria-selected={dockTab === 'build'} className={dockTab === 'build' ? 'tab-on' : ''} onClick={() => setDockTab('build')}>
                  Bauen ({state.shop.length})
                </button>
                <button type="button" role="tab" aria-selected={dockTab === 'cats'} className={dockTab === 'cats' ? 'tab-on' : ''} onClick={() => setDockTab('cats')}>
                  Katzen ({CAT_IDS.reduce((a, c) => a + state.cats[c].moves + (canUseActive(state, c) ? state.cats[c].actives : 0), 0)})
                </button>
              </div>

              <section className={`panel dock-section ${dockTab === 'build' ? 'tab-active' : ''}`}>
                <div className="panel-head">
                  <h2 className="panel-title">Bau-Auslage</h2>
                  <button type="button" disabled={state.phase !== 'day' || state.leckerli < rrCost} onClick={handleReroll}>
                    🔄 Reroll ({rrCost === 0 ? 'gratis' : `${rrCost} L`})
                  </button>
                </div>
                <div className="shop-row" style={{ gridTemplateColumns: `repeat(${state.shop.length}, minmax(0, 1fr))` }}>
                  {state.shop.map((t, i) => {
                    const b = BUILDINGS[t];
                    const isSel = mode.kind === 'build' && mode.slot === i;
                    const cost = buildCost(state, t).cost;
                    const affordable = canAfford(state, t);
                    return (
                      <button
                        key={`${t}-${i}`}
                        type="button"
                        className={`shop-card ${isSel ? 'selected' : ''} ${!affordable ? 'unaffordable' : ''}`}
                        aria-pressed={isSel}
                        disabled={!affordable}
                        onClick={() => select(isSel ? IDLE : { kind: 'build', slot: i, pos: null })}
                      >
                        <span className="shop-top">
                          <TileIcon id={t} size={26} />
                          <span className={`cost-pill ${!affordable ? 'too-expensive' : ''}`}>{cost} L</span>
                        </span>
                        <span className="shop-name">{b.name}</span>
                        <span className="tag-list">{tagsOf(state, t).map((tg) => <span key={tg} className="tag">{tg}</span>)}</span>
                        <span className="shop-meta">+{b.baseSp} SP{b.income ? ` · +${b.income} L` : ''}{b.baseRuhe ? ` · ${signed(b.baseRuhe)} %` : ''}</span>
                      </button>
                    );
                  })}
                </div>
                {mode.kind === 'build' && (
                  <div className="small">
                    <div className="pos">+ {BUILDINGS[state.shop[mode.slot]].positive}</div>
                    <div className="neg">− {BUILDINGS[state.shop[mode.slot]].negative}</div>
                  </div>
                )}
              </section>

              <section className={`panel dock-section ${dockTab === 'cats' ? 'tab-active' : ''}`}>
                <div className="panel-head">
                  <h2 className="panel-title">Mimi, Waldi &amp; Jette</h2>
                  {waldiOnEmpty && state.buildings.length > 0 && <span className="hint">Setz Waldi auf ein Gebäude!</span>}
                </div>
                <div className="cats-row">
                  {CAT_IDS.map((c) => {
                    const cs = state.cats[c];
                    const moving = mode.kind === 'move' && mode.cat === c;
                    const acting = mode.kind === c;
                    return (
                      <div key={c} className={`cat-card ${activeCat === c ? 'selected' : ''}`} data-cat-card={c}>
                        <img src={PORTRAITS[c]} alt={CATS[c].name} />
                        <div className="cat-card-name">{CATS[c].name}</div>
                        <div className="cat-btns">
                          <button type="button" disabled={cs.moves <= 0} aria-pressed={moving}
                            aria-label={`${CATS[c].name} bewegen (${cs.moves})`}
                            onClick={() => select(moving ? IDLE : { kind: 'move', cat: c, pos: null })}>
                            Bewegen ({cs.moves})
                          </button>
                          <button type="button" className="btn-gold" disabled={!canUseActive(state, c)} aria-pressed={acting}
                            aria-label={`${CATS[c].name}: ${CATS[c].activeName} (${cs.actives})`}
                            title={CATS[c].active}
                            onClick={() => select(acting ? IDLE : activeMode(c))}>
                            {CATS[c].activeName} ({cs.actives})
                          </button>
                          {c === 'jette' && (!has(state, 'doppel') ? (
                            <button type="button" className="axis-btn" data-testid="jette-axis"
                              onClick={() => { sound.select(); setState(toggleJetteAxis(state)); }}
                              title="Jettes Revier umschalten (X oder Klick auf Jette im Grid)">
                              {state.jetteAxis === 'row' ? '↔ Zeile' : '↕ Spalte'}
                            </button>
                          ) : <span className="tag">✚ Kreuz</span>)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="panel sticky-actions">
                <div className="actions-row">
                  <button type="button" disabled={!canUndo(state)} onClick={handleUndo}>↩ Undo ({state.undoLeft})</button>
                  <button type="button" className="btn-primary" onClick={handleEndDay}>
                    <MoonIcon size={17} /> Abend auswerten
                  </button>
                </div>
              </section>
            </>
          )}
        </aside>
      </main>

      {state.phase === 'event' && !rulesOpen && <EventModal state={state} onChoose={handleChooseEvent} />}
      {state.phase === 'draft' && !rulesOpen && (
        <DraftModal state={state} onPick={(id: UpgradeId | null) => { sound.select(); setState(pickUpgrade(state, id)); }} />
      )}
      {rulesOpen && <RulesModal onClose={() => setRulesOpen(false)} />}
    </div>
  );
}
