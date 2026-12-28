import { Component, type ErrorInfo, type ReactNode } from 'react';
import { clearRun } from '../game/storage';

interface State { error: Error | null }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State { return { error }; }
  componentDidCatch(_err: Error, _info: ErrorInfo) { /* captured for fallback UI */ }

  reset = () => {
    try { clearRun(window.localStorage); } catch { /* ignore */ }
    this.setState({ error: null });
    window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="app">
        <section className="hero" role="alert">
          <h1>🐾 Hoppla — ein Fehler im Katzenviertel</h1>
          <p className="muted flush">
            Beim Laden oder Spielen ist etwas schiefgelaufen. Du kannst den gespeicherten Run zurücksetzen und frisch starten.
          </p>
          <button type="button" className="btn-primary" onClick={this.reset}>
            Spielstand zurücksetzen &amp; neu laden
          </button>
        </section>
      </main>
    );
  }
}
