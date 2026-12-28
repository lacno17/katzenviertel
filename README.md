# Katzenviertel · Mimi, Waldi & Jette

Ein gemütliches Cozy-City-Builder- & Roguelite-Webspiel im Browser – mit Pascals drei Katzen **Mimi**, **Waldi** („Pupsi“) und **Jette**.

**▶ Online spielen:** https://lacno17.github.io/katzenviertel/

## Worum geht's?

Baue über einen **7-Tage-Run (Mo–So)** auf einem **6×6-Hof** ein Katzenviertel aus 9 Gebäuden (Kratzbaum, Fischbude, Kartonburg, Kuschelhöhle, …). Jeden Abend wird das gesamte Board ausgewertet: Nachbarschafts-Synergien bringen Schnurrpunkte (SP), Konflikte kosten Ruhe. Erreiche das Tagesziel (25 → 180 SP), sonst verlierst du eines von 2 Pfoten-Herzen. Nach Tag 7 geht es nahtlos im **Endlosmodus** weiter.

- **Mimi, Waldi & Jette** stehen als eigener Layer auf dem Grid – jede mit einer Passiv-Aura und einer täglichen Aktiv-Fähigkeit.
- **Morgen-Events:** 8 Wetter-/Tages-Events mit je zwei echten Entscheidungen (A/B).
- **Abend-Draft:** 1 aus 3 Upgrade-Karten (oder überspringen für +2 Leckerli).
- **Sound:** Web-Audio-Synthesizer (Marimba/Kalimba), ohne externe Sound-Dateien, mit Mute-Schalter.
- **Speichern:** Aktiver Run und Highscores liegen im `localStorage` – nach einem Reload geht es weiter.

## Steuerung

**Touch/Maus:** Karte oder Katze wählen → 1. Tap für Vorschau → 2. Tap oder Button zum Bestätigen.

**Tastatur:**

| Taste | Aktion |
| --- | --- |
| Pfeiltasten | Fokus im Grid bewegen |
| `Enter` / `Leertaste` | Wählen / bestätigen |
| `1` `2` `3` | Bau-Karte wählen |
| `M` `W` `J` | Mimi / Waldi / Jette bewegen |
| `Umschalt`+`M`/`W`/`J` | Aktiv-Fähigkeit der Katze |
| `X` | Jettes Achse umschalten (Zeile/Spalte) |
| `R` | Reroll |
| `Z` | Undo |
| `E` | Abend auswerten |
| `H` / `?` | Regeln |
| `S` | Ton an/aus |
| `Esc` | Abbrechen |

## Lokal entwickeln

Voraussetzung: Node.js 18+.

```bash
npm install
npm run dev      # Dev-Server auf http://127.0.0.1:5173
npm test         # Vitest-Suite
npx tsc --noEmit # Typecheck
npm run build    # Production-Build nach dist/
npm run preview  # dist/ lokal ansehen
```

Stack: React 19, TypeScript, Vite, Vitest. Die Spiellogik liegt in `src/game/`, die UI in `src/components/`, der Sound in `src/audio/`.

## Design

Die vollständige Design- & Balancing-Spec liegt in [DESIGN_SPEC.md](./DESIGN_SPEC.md).

Die Live-Version wird aus dem Branch `gh-pages` über GitHub Pages ausgeliefert.
