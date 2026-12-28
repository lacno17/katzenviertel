import { CATS, CAT_IDS } from '../game/data';
import { sevenDayScore, totalScore } from '../game/engine';
import type { GameState } from '../game/state';
import type { Highscores } from '../game/storage';
import { PORTRAITS } from './portraits';

function Trio() {
  return (
    <div className="portraits-trio">
      {CAT_IDS.map((c) => (
        <figure key={c} className="portrait-figure" style={{ margin: 0 }}>
          <img src={PORTRAITS[c]} alt={CATS[c].name} />
          <figcaption><strong>{CATS[c].name}</strong></figcaption>
        </figure>
      ))}
    </div>
  );
}

function ScoreBoxes({ scores }: { scores: Highscores }) {
  return (
    <div className="score-grid">
      <div className="score-box"><div className="num">{scores.best7}</div><div className="lbl">Bester 7-Tage-Score</div></div>
      <div className="score-box"><div className="num">{scores.highestEndless || '—'}</div><div className="lbl">Höchster Endlos-Tag</div></div>
      <div className="score-box"><div className="num">{scores.wins}</div><div className="lbl">Gewonnene Runs</div></div>
    </div>
  );
}

function ScoreList({ scores }: { scores: Highscores }) {
  if (!scores.runs.length) return <p className="muted flush small">Noch keine abgeschlossenen Runs.</p>;
  return (
    <ol className="score-list" aria-label="Bestenliste">
      {scores.runs.slice(0, 5).map((r) => (
        <li key={r.id}><strong>{r.sevenDay} SP</strong> <span className="muted">· Tag {r.day}{r.won ? ' · 🏆 gewonnen' : ''}</span></li>
      ))}
    </ol>
  );
}

export function StartScreen({
  scores, onStart, onRules,
}: {
  scores: Highscores; onStart: () => void; onRules: () => void;
}) {
  return (
    <main className="app">
      <section className="hero">
        <span className="day-pill">Cozy-City-Builder &amp; Roguelite</span>
        <h1 style={{ margin: 0, fontSize: 'clamp(1.5rem, 5vw, 2.2rem)' }}>Katzenviertel · Mimi, Waldi &amp; Jette</h1>
        <Trio />
        <p style={{ margin: 0, maxWidth: '52ch' }} className="muted">
          Baue über 7 Tage den gemütlichsten Hinterhof der Stadt. Kombiniere 9 Gebäude, nutze die Fähigkeiten
          von Mimi, Waldi und Jette und halte die Ruhe hoch für den ×1,5-Bonus!
        </p>
        <div className="actions-row" style={{ width: '100%', maxWidth: 420 }}>
          <button type="button" className="btn-primary" onClick={onStart}>Neuer Run</button>
          <button type="button" onClick={onRules}>📖 Regeln</button>
        </div>
        <ScoreBoxes scores={scores} />
        <ScoreList scores={scores} />
      </section>
    </main>
  );
}

export function EndScreen({
  state, scores, onEndless, onRestart,
}: {
  state: GameState; scores: Highscores; onEndless: () => void; onRestart: () => void;
}) {
  const victory = state.phase === 'victory';
  const score7 = sevenDayScore(state);
  const all = totalScore(state);

  return (
    <main className="app">
      <section className="hero">
        <span className="day-pill">{victory ? '🏆 7 Tage gemeistert!' : '🐾 Run beendet'}</span>
        <h1 style={{ margin: 0 }}>
          {victory ? 'Das schönste Katzenviertel!' : `Geschafft bis Tag ${state.day}`}
        </h1>
        <Trio />
        <p style={{ margin: 0 }} className="muted">
          {victory
            ? 'Mimi, Waldi und Jette schnurren im Chor. Du kannst jetzt nahtlos im Endlosmodus weiterbauen!'
            : 'Keine Pfoten-Herzen mehr übrig — beim nächsten Run klappt die Synergie noch besser.'}
        </p>
        <div className="score-grid">
          <div className="score-box"><div className="num">{score7}</div><div className="lbl">7-Tage-Score</div></div>
          <div className="score-box"><div className="num">{all}</div><div className="lbl">Gesamt-SP</div></div>
          <div className="score-box"><div className="num">{state.history.filter((h) => h.perfect).length}</div><div className="lbl">Perfekte Tage</div></div>
        </div>
        <ScoreBoxes scores={scores} />
        <ScoreList scores={scores} />
        <div className="actions-row" style={{ width: '100%', maxWidth: 420 }}>
          {victory && <button type="button" className="btn-primary" onClick={onEndless}>∞ Endlosmodus (Tag 8)</button>}
          <button type="button" className={victory ? 'btn-gold' : 'btn-primary'} onClick={onRestart}>Neuer Run</button>
        </div>
      </section>
    </main>
  );
}
