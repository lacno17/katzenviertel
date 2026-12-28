# Katzenviertel · Mimi, Waldi & Jette — Finale Design- & Balancing-Spec (v1.0 LOCKED)

**Status:** LOCKED nach Phase-2 Mutual Peer Review (`Funke-2 · head of creativity` × `Researchy-12` × `Ada-1 · Head of Bots`, 28.12.2026).  
**Ziel:** Voll spielbares, hochwertiges Cozy-City-Builder- & Roguelite-Webspiel (Desktop + Mobile, Hoch- & Querformat, Deutsch, zero externe Server-Abhängigkeiten, LocalStorage-Highscores & Run-Autosave).

---

## 1. Kern-Loop, Grid & Ressourcen

### Grid & Terrain-Anker
- **Größe:** **6×6-Grid** (36 Felder, Koordinaten `(x, y)` mit `0..5`). Auf 360-px-Viewports ca. 57×57 px/Feld (erfüllt ≥48 dp Touch-Standard komfortabel).
- **Feste Terrain-Anker (2 pro Run, zufällig platziert):**
  1. `sonnenfenster` (**Sonnenfenster**): zufällig in Zeile `y = 0` (oberer Rand). Nicht bebaubar.
  2. `hofbaum` (**Alter Hofbaum**): zufällig im Innenbereich `x ∈ [1..4], y ∈ [1..4]`. Nicht bebaubar.
- **Katzen-Overlay-Layer (Eindeutige Regel):**
  - **Mimi, Waldi & Jette** stehen auf einem eigenen Layer **ÜBER** dem Grid (Koordinate `(x, y)`).
  - **Max. 1 Katze pro Feld** (nie überlappend).
  - Katzen **blockieren keine Baufelder**: Man darf auf einem Feld bauen, auf dem eine Katze sitzt (sie bleibt gemütlich darauf sitzen), und man darf Katzen auf freie ODER bebaute Felder versetzen (außer auf Terrain-Anker? **Klarstellung:** Katzen dürfen auf alle 36 Felder inkl. bebauter Felder, nur nicht auf das Feld einer anderen Katze; auf Terrain-Ankern dürfen sie auch sitzen, bringen dort aber keinen Gebäude-Verdoppler).
  - Startpositionen Tag 1 (zufällig auf 3 verschiedenen freien Feldern, nicht auf Terrain-Ankern).

### Run-Länge & Tages-Ablauf (4 Phasen)
- **7-Tage-Run (Mo–So)** + nahtloser **Endlosmodus ab Tag 8** (Tagesziel ab Tag 8: `vorheriges Ziel + 35` pro Tag).
- **4 Phasen pro Tag:**
  1. **Morgen-Event:** 1 zufälliges Event (keine Wiederholung im selben 7-Tage-Run; `Vollmond-Zoomies` erst ab Tag 4) mit 2 echten Entscheidungen (A/B).
  2. **Tag (Bauen & Taktik):** Gebäude aus 3er-Auslage kaufen/platzieren, Katzen bewegen (1× gratis/Tag je Katze), Katzen-Aktiv-Fähigkeiten nutzen (1×/Tag je Katze), 1× Gratis-Undo/Tag. **Live-Vorschau** zeigt jederzeit die aktuelle abendliche Gesamt-SP & Ruhe!
  3. **Abend-Kaskade:** Animierte Auswertung des **GESAMTEN Boards** (nicht nur Neubauten!) in fester Berechnungsreihenfolge (siehe Abschnitt 2). Bei `prefers-reduced-motion` statische Sofort-Auswertung.
  4. **Abend-Draft (nach Tag 1–6; im Endlosmodus nach jedem Tag, solange noch ungezogene Karten im Pool sind):** 1 aus 3 permanenten Upgrade-Karten wählen (oder „Überspringen“ für `+2 L`).

### 3 Ressourcen & Zielkurve (Python-verifiziert)
1. **Schnurrpunkte (SP) — Tages-Score (gesamtes Board):**
   - **Verifizierte 7-Tage-Zielkurve:**
     - Tag 1 (Mo): **25**
     - Tag 2 (Di): **45**
     - Tag 3 (Mi): **65**
     - Tag 4 (Do): **85**
     - Tag 5 (Fr): **120**
     - Tag 6 (Sa): **150**
     - Tag 7 (So): **180**
   - **Pfoten-Herzen (2 Leben):** Wird das Tagesziel am Abend verfehlt, verliert man 1 Herz (bei 0 = Run beendet mit Run-Zusammenfassung & Highscore-Speicherung).
   - **Perfekter Tag:** Erreicht man **≥ 130 %** des Tagesziels, gibt es **+2 Bonus-Leckerli** am nächsten Morgen.
   - Überschuss-SP werden **nicht** auf den nächsten Tag übertragen.
2. **Leckerli (L) — Bau- & Reroll-Währung:**
   - **Start (Tag 1):** `8 L`.
   - **Morgen-Einkommen (ab Tag 2):** `+6 L` Basis + Gebäude-Einkommen (`Fischbude +2 L`, `Milchbar +1 L`, ggf. Upgrades/Events).
   - **Bau-Auslage:** 3 zufällige Gebäude-Karten (keine Duplikate in der Auslage; bei Kauf einer Karte rückt sofort eine neue Karte nach).
   - **Reroll:** 1. Reroll pro Tag **gratis**, jeder weitere **2 L**. **Rerolls sind vom Undo ausgeschlossen** (Anti-Scumming).
   - **Kosten-Floor:** Kein Gebäude kostet jemals weniger als **2 L** (auch mit Rabatten; Ausnahme: explizit kostenlose Event-/Mimi-Kartonburgen).
3. **Ruhe / Gemütlichkeit (0–100 %, Basis 50 % pro Tag):**
   - Wird live aus Basis `50 %` + permanente Event-Tagesmodifikatoren + Gebäude-Basis-Ruhe + Paar-Mali (einmal pro Paar!) + Katzen-Auren berechnet und auf `[0, 100]` geclampt.
   - **Globaler Abend-Multiplikator (auf Gesamt-SP ganz am Ende):**
     - **≥ 75 %** (mit `Samtpfoten-Ruhe`: **≥ 65 %**) = *„Tiefenentspannt“* → **×1,5 SP**
     - **40–74 %** (bzw. 40–64 %) = *„Gemütlich“* → **×1,0 SP**
     - **< 40 %** = *„Unruhig“* → **×0,75 SP**

---

## 2. Exakte Scoring- & Anti-Snowball-Formel (Single Source of Truth)

Die Berechnungs-Engine (`src/game/scoring.ts`) muss **100 % pur & deterministisch** sein, damit Live-Vorschau, Abend-Kaskade und Unit-Tests identische Zahlen liefern.

### Harte Anti-Snowball-Regeln
1. **Nachbar-Cap:** Pro Gebäude zählt derselbe positive Nachbar-Bonus **höchstens 3×** (z. B. Kartonburg neben 4 Kartonburgen = max. `3 × 4 = +12 SP`).
2. **Gebäude-Multiplikator-Cap:** Der effektive Multiplikator auf Gebäude-Ebene (Waldi, Events wie Sonnenstrahl/Fischmarkt/Vollmond) ist auf **max. ×2,0** gedeckelt.
3. **Waldi × Jette Trennung:** Waldi verdoppelt `(Basis-SP + positive Adjacency-SP)`, **nicht** Jettes `+25 %`-Aufschlag (Jettes Aufschlag wird additiv nach Waldi addiert).
4. **Paar-Ruhe-Malus nur EINMAL pro Paar:** Wenn zwei benachbarte Gebäude sich gegenseitig Ruhe abziehen (z. B. `Sonnenplatz` ↔ `Fischbude`), wird **nur der höhere Einzel-Malus des Paares einmalig** berechnet (nicht beide summiert! Also `max(8%, 10%) = -10%` statt `-18%`).
5. **Kein negatives Gebäude:** Jedes Gebäude trägt mindestens **0 SP** bei (`Math.max(0, buildingSp)`).
6. **Rundung:** Zwischenschritte in Fließkomma, finale Tages-SP auf ganze Zahl gerundet (`Math.round`).

### Berechnungsreihenfolge pro Abend (und Live-Preview)
1. **Pro Gebäude `b` (falls nicht durch Staubsauger-Alarm Option A blockiert → dann 0 SP):**
   - `base = b.baseSp + upgradeFlatSp(b)` (z. B. Goldene Morgenstunde `+3 SP`, Sommerregen Option B `+2 SP`).
   - `adjPos` = Summe aller positiven Nachbarschafts- & Terrain-Boni (je Regeltyp max. 3× pro Gebäude) + Katzenminze-Nachbar-Boost + Mimis Passiv (`+1 SP` pro unterschiedlichem Gebäudetyp unter Mimis 4 Nachbarn, max. `+3 SP` je Nachbar) + Waldis Flausch-Aura (`+3 SP` für `[Ruhe]`-Nachbarn von Waldi).
   - `adjNeg` = Summe negativer SP-Nachbarschaften (z. B. Fensterbank neben Fensterbank `-2`, Milchbar neben Milchbar `-4`, Dachgarten-Turm neben Dachgarten-Turm `-6`). **Falls `b` orthogonal neben Mimi liegt und Mimi heute ihre Aktiv-Fähigkeit genutzt hat, werden alle negativen SP- & Ruhe-Mali von `b` für heute ignoriert!**
   - `bldgMult` = Produkt aus Waldi-Passiv (`×2` wenn Waldi auf `b`) und Event-Multiplikatoren (Sonnenstrahl-Zeile `×1,5`, Sommerregen Option A `×0,5` für Aussicht/Kartonburg ohne Architektin, Fischmarkt Option A `×2` für Futter, Vollmond Option A `×2` für Aktion), **gecappt auf max. `2.0`**.
   - `jetteBonus` = Wenn `b` in Jettes aktiver Zeile (oder Spalte; mit `Jettes Doppel-Kommando` beides) liegt: `adjPos * 0.25`.
   - `buildingSp = Math.max(0, (base + adjPos + adjNeg) * bldgMult + jetteBonus)`.
2. **Board-Summe:** `subtotal = sum(buildingSp) + eventInstantSp + sparbuchBonus + dreierKonzertBonus`.
   - `Leckerli-Sparbuch`: `Math.min(8, Math.floor(leckerli / 2))` SP.
   - `Dreier-Schnurr-Konzert`: Wenn alle 3 Katzen orthogonal zusammenhängend stehen (jede Katze grenzt orthogonal an mind. 1 andere Katze): `+10 SP` und `+5 % Ruhe` (plus wenn `Dreier-Schnurr-Konzert` aktiv, Bonus direkt im Breakdown sichtbar!).
3. **Ruhe berechnen:** `ruhe = clamp(50 + sum(buildingBaseRuhe) + sum(uniquePairRuhePenalties) + waldiRuheAura + waldiGoldenRuhe + eventRuheDelta + dreierKonzertRuhe, 0, 100)`.
4. **Globaler Ruhe-Multiplikator:** `finalSp = Math.round(subtotal * ruheMultiplier(ruhe))`.

---

## 3. Die 3 Katzen (mit eigenen Portraits)

Portraits liegen bereit unter `/workspace/katzenviertel/assets/` (in `public/assets/` bzw. `src/assets/` kopieren!):
- `mimi_portrait.png`
- `waldi_portrait.png`
- `jette_portrait.png`

1. **Mimi** *(Entdeckerin · Ingwer-Weiß Bicolor)*
   - **Passiv („Entdeckerdrang“):** Jedes der 4 orthogonal benachbarten Gebäude um Mimi erhält **+1 SP pro unterschiedlichem Gebäudetyp** unter Mimis 4 Nachbarn (**max. +3 SP pro Nachbar**).
   - **Aktiv („Pfoten-Fund“ · 1×/Tag, deterministisch!):** Mimi springt auf ein gewähltes **freies** Feld. Spieler wählt deterministisch:
     - **A:** `+3 Leckerli` (mit `Mimis Schatzkarte`: `+5 Leckerli`), ODER
     - **B:** Kostenlose `Kartonburg` direkt auf diesem Feld platzieren.
     - **Zusätzlich (bei A & B):** Negiert bis Tagesende alle negativen SP- & Ruhe-Mali auf Mimis 4 orthogonalen Nachbarfeldern.
2. **Waldi („Pupsi“)** *(Genießerin & Strategin · Calico)*
   - **Passiv („Sonnenanbeterin“):** Das Gebäude **unter Waldi** zählt am Abend doppelt (`×2`, Gebäude-Mult-Cap `×2,0`, verdoppelt nicht Jettes `+25 %`). Jedes orthogonal angrenzende `[Ruhe]`-Gebäude bringt **+5 % Ruhe**. *(Sitzt Waldi auf einem leeren Feld, zeigt die UI einen dezenten Hinweis: „Setz Waldi auf ein Gebäude!“)*
   - **Aktiv („Genießer-Nickerchen“ · 1×/Tag):** Vergoldet ein gewähltes **bebautes** Gebäude bis Tagesende → es erzeugt heute zusätzlich **+2 Leckerli** (sofort gutgeschrieben) und **+10 % Ruhe**.
3. **Jette** *(Die Chefin & Taktikerin · Torbie/Caliby)*
   - **Passiv („Revier-Kommando“):** Alle Gebäude in Jettes kompletter **Zeile ODER Spalte** (per Klick/Button umschaltbar) erhalten **+25 % auf ihre positiven Nachbarschafts-SP-Boni** (inkl. Gebäude unter ihr).
   - **Aktiv („Chef-Umplanung“ · 1×/Tag):** Tauscht die Positionen von **2 beliebigen gebauten Gebäuden** auf dem Grid kostenlos (Katzen auf diesen Feldern bleiben an ihrer Koordinate sitzen).

---

## 4. Die 9 Gebäude & Nachbarschafts-Synergien

Tags: `[Ruhe]`, `[Aktion]`, `[Futter]`, `[Aussicht]`. Orthogonale 4er-Nachbarschaft.

| # | Gebäude | Kosten | Tags | Basis | Positive Synergien (max. 3× je Regel) | Negative Synergien (Paar-Ruhe 1× pro Paar) |
|---|---|---|---|---|---|---|
| 1 | **Sonnenplatz** | 3 L | `[Ruhe]` | +4 SP, +5 % Ruhe | Neben *Fensterbank*, *Sonnenfenster* oder *Hofbaum*: **+5 SP** | Neben *Fischbude* oder *Katzenminze-Beet*: **−8 % Ruhe** |
| 2 | **Fensterbank** | 4 L | `[Aussicht]` | +5 SP | Am Grid-Rand (`x∈{0,5}` oder `y∈{0,5}`): **+4 SP** (1×). Neben *Sonnenplatz* oder *Kratzbaum*: **+4 SP** | Neben anderer *Fensterbank*: **−2 SP** |
| 3 | **Kratzbaum** | 4 L | `[Aktion]` | +5 SP | Neben *Fischbude* oder *Kuschelhöhle*: **+5 SP**. Pro `[Aussicht]`-Nachbar: **+3 SP** | Neben *Katzenminze-Beet*: **−5 % Ruhe**, dafür **+6 SP** |
| 4 | **Fischbude** | 5 L | `[Futter]` | +3 SP, **+2 L/Tag** | Neben *Kratzbaum* oder *Milchbar*: **+4 SP** | Neben *Sonnenplatz* oder *Kuschelhöhle*: **−10 % Ruhe** |
| 5 | **Kuschelhöhle** | 4 L | `[Ruhe]` | +4 SP, +10 % Ruhe | **0** `[Aktion]`- und **0** `[Futter]`-Nachbarn: **+8 SP** („Stille Oase“) | Pro `[Aktion]`-Nachbar: **−6 % Ruhe** |
| 6 | **Kartonburg** | 2 L | `[Aktion]` | +2 SP | Pro benachbarter *Kartonburg*: **+4 SP** (max. 3×). Orthogonal neben *Mimi*: **+6 SP** | Sommerregen Opt. A (ohne Architektin): **×0,5 SP** |
| 7 | **Milchbar** | 5 L | `[Futter]` | +6 SP, **+1 L/Tag** | **+3 SP** pro unterschiedlichem Tag unter den 4 Nachbarn (max. +12 SP) | Neben zweiter *Milchbar*: **−4 SP** |
| 8 | **Katzenminze-Beet** | 6 L | `[Ruhe]`, `[Aktion]` | +7 SP, −5 % Ruhe | Alle 4 orthogonalen Nachbar-Gebäude erhalten **+3 SP** (mit *Zoomie-Kontrolle*: **+5 SP**) | Neben *Sonnenplatz*: **−8 % Ruhe** |
| 9 | **Dachgarten-Turm** | 7 L | `[Aussicht]` | +8 SP, +5 % Ruhe | **+2 SP** für jedes `[Ruhe]`-Gebäude in gleicher Zeile & Spalte (max. +12 SP) | Neben zweitem *Dachgarten-Turm*: **−6 SP** |

---

## 5. Die 12 Upgrade-Karten (Abend-Draft, 1 aus 3 + Überspringen für +2 L)

**Seltenheits-Quoten (Common / Uncommon / Rare):**
- Draft nach Tag 1–2: **70 / 25 / 5 %**
- Draft nach Tag 3–4: **55 / 33 / 12 %**
- Draft nach Tag 5+: **40 / 40 / 20 %**
- **Regeln:** Max. **1 Rare** pro Draft-Angebot. **Pity-Timer:** Nach 2 Drafts ohne Uncommon/Rare garantiert das nächste Angebot mind. 1 Uncommon+. Keine bereits gewählte Karte doppelt.

| # | Name | Tier | Archetyp | Finaler Effekt (balanciert) |
|---|---|---|---|---|
| 1 | **Goldene Morgenstunde** | Common | Ruhe/Genuss | Alle *Sonnenplätze* & *Fensterbänke* geben **+3 SP** und **+3 % Ruhe**. |
| 2 | **Mimis Schatzkarte** | Common | Katzen | Mimis „Pfoten-Fund“ (Option A) gibt **+5 L** statt +3 L, und Mimi darf **2×/Tag** umziehen. |
| 3 | **Pfoten-Rabatt** | Common | Katzen | Das erste Gebäude pro Tag direkt orthogonal neben einer Katze kostet **1 L weniger** (Kosten-Floor **2 L**, **max. 1×/Tag**). |
| 4 | **Leckerli-Sparbuch** | Common | Ökonomie | Am Abend bringt je **2 ungenutzte Leckerli +1 SP** (**max. +8 SP/Tag**). |
| 5 | **Karton-Architektin** | Uncommon | Cluster | *Kartonburgen* zählen zusätzlich als `[Ruhe]` und verlieren bei Regen keine SP. |
| 6 | **Doppelte Portion** | Uncommon | Ökonomie | Wenn mindestens 1 `[Futter]`-Gebäude auf dem Board steht: **+1 Leckerli/Tag extra** (einmalig pro Tag, kein Snowball). |
| 7 | **Samtpfoten-Ruhe** | Uncommon | Ruhe/Genuss | Schwelle für „Tiefenentspannt“ (`×1,5 SP`) sinkt von **75 % auf 65 %**. |
| 8 | **Zoomie-Kontrolle** | Uncommon | Cluster/Aktion | Ruhe-Abzug von *Katzenminze-Beeten* halbiert (`−2,5 %`, gerundet `−2 %`); ihr Nachbar-Bonus steigt von `+3` auf **+5 SP**. |
| 9 | **Schalldichte Hecken** | Uncommon | Vielfalt | Negative Ruhe-Abzüge zwischen `[Ruhe]` und `[Futter]` werden **halbiert**, und jedes `[Ruhe]`-Gebäude neben `[Futter]` erhält **+2 SP**. |
| 10 | **Waldis Flausch-Aura** | Rare | Ruhe/Genuss | Waldis ×2 gilt weiter für ihr Feld; zusätzlich erhalten alle orthogonal angrenzenden `[Ruhe]`-Gebäude **+3 SP**. |
| 11 | **Jettes Doppel-Kommando** | Rare | Katzen | Jettes „Revier-Kommando“ wirkt auf **Zeile UND Spalte gleichzeitig** (Kreuz-Aura). **Trade-off:** Jette darf nur noch **alle 2 Tage** umgezogen werden. |
| 12 | **Dreier-Schnurr-Konzert** | Rare | Katzen | Stehen Mimi, Waldi und Jette am Abend orthogonal zusammenhängend (jede Katze grenzt orthogonal an mind. 1 andere): **+10 Bonus-SP** und **+5 % Ruhe**. |

---

## 6. Die 8 Tages-/Wetter-Events (je 2 echte Entscheidungen)

1. **Sonnenstrahl-Welle** *(1 zufällige Zeile leuchtet golden)*:
   - **A:** Gebäude in der goldenen Zeile heute **×1,5 SP** (beachtet Gebäude-Cap ×2,0), dafür heute **−2 L** (sofort, min. 0).
   - **B:** **+4 L** sofort, kein Zeilen-Bonus.
2. **Sommerregen:**
   - **A:** `[Ruhe]`-Gebäude heute **+5 SP & +5 % Ruhe**, aber `[Aussicht]` & *Kartonburgen* (ohne Architektin) heute **×0,5 SP**.
   - **B:** *Regendächer spannen (3 L, deaktiviert falls < 3 L)* → Kein Malus, alle Gebäude heute **+2 SP**.
3. **Paketlieferung:**
   - **A:** Platziere **2 kostenlose Kartonburgen** auf freien Feldern (interaktiv platzierbar oder per Auto-Place-Button), heute **−5 % Ruhe**.
   - **B:** **+4 L** sofort, keine Kartons.
4. **Besuch von Freunden:**
   - **A:** *Streicheln lassen* → **+15 SP** heute (Event-Bonus) & **+2 L** sofort, aber **−15 % Ruhe**.
   - **B:** *Unterm Sofa verstecken* → **+15 % Ruhe** heute, heute nur 2 statt 3 Gebäude in der Bau-Auslage.
5. **Fischmarkt-Tag:**
   - **A:** `[Futter]`-Gebäude heute **×2 SP** & geben sofort **+1 L extra pro `[Futter]`-Gebäude** (max. +3 L), aber **−10 % Ruhe**.
   - **B:** *Kostprobe* → **+3 L** sofort & **+5 % Ruhe**.
6. **Staubsauger-Alarm!** *(zufällige 2×2-Zone markiert)*:
   - **A:** *Aushalten* → Gebäude in der 2×2-Zone geben heute **0 SP** & **−10 % Ruhe**, dafür **+5 L** Schmerzensgeld sofort.
   - **B:** *Jette verjagt ihn* → Jettes Aktiv-Fähigkeit für heute verbraucht, Zone komplett frei & **+10 % Ruhe**.
7. **Tauben-Schwärme:**
   - **A:** *Schnatter-Konzert* → `[Aussicht]`-Gebäude heute **+6 SP**, aber **−8 % Ruhe**.
   - **B:** *Vorhänge zu* → **+10 % Ruhe**, `[Aussicht]`-Gebäude zählen heute nur ihre Basis-SP (keine Synergien).
8. **Vollmond-Zoomies** *(erst ab Tag 4)*:
   - **A:** `[Aktion]`-Gebäude heute **×2 SP**, aber **−20 % Ruhe**.
   - **B:** *Leckerli-Ablenkung (4 L, deaktiviert falls < 4 L)* → Ruhe bleibt stabil, alle 3 Katzen erhalten heute eine **2. Nutzung ihrer Aktiv-Fähigkeit**.

---

## 7. Visual Direction, WCAG-AA Palette & Mobile/Desktop UX (QA-verbindlich)

### WCAG-AA-verifizierte Palette („Warm Afternoon Courtyard“)
- **Flächen:** Hintergrund `#F6EFE6` (warmes Pergament), Grid-Schachbrett `#DDE7D3` (Salbei) & `#EDE2D2` (Sand), Karten-Fläche `#FFFDF9`, Grid-Feldrahmen `#7E6F64` (4,24:1 ✅).
- **Dekorative Akzente (nur Flächen/Badges mit `#3A2D28`-Text darauf!):** Honig-Amber `#F4A261`, Sonnengold `#F2CC8F`, Warm-Koralle `#E76F51`, Salbei-Teal `#2A9D8F`.
- **WCAG-AA Text- & UI-Tokens (≥4,5:1 Text, ≥3:1 UI):**
  - Primärtext `#3A2D28` (11,61:1) · Sekundärtext `#625149` (6,59:1)
  - Amber-Text `#944908` · Amber-UI `#B55D10` · Gold-Text `#7A5505`
  - Koralle-Text `#AD341B` · Koralle-UI `#C9462A`
  - Teal-Text `#156B60` · Teal-UI `#1D7E72`
  - **Positiv-Signal:** `#1B6937` + **`+`-Präfix** + **durchgezogene SVG-Verbindungslinie**
  - **Negativ-Signal:** `#A82424` + **`−`-Präfix** + **gestrichelte SVG-Verbindungslinie** + **45°-Schraffur** auf Konfliktfeldern

### Harte UX- & Accessibility-Anforderungen (Code Review QA prüft jeden Punkt!)
- **Touch-Targets:** Grid-Felder auf 360-px-Handys ≥ 48×48 CSS-px (~57 px bei 6×6); alle Buttons ≥ 44×44 px; Abstand ≥ 8 px; kein horizontales Scrollen bei 360 px Breite.
- **Einhand-Bedienung (Hochformat):** Oben reine Statusleiste (Tag, SP-Zielbalken inkl. Live-Vorschau `31 → 38 / 45`, Pfoten-Herzen, Leckerli, Ruhe-Meter); Mitte 6×6-Grid; unten (Thumb Zone) Dock mit 3 Katzen-Avataren, 3 Bau-Karten, „Platzieren“- & „Abbrechen“-Buttons, „Undo“, „Abend auswerten“.
- **2-Step Touch-Flow (kein versehentliches Platzieren!):**
  - Bau-Karte wählen → **1. Tap auf Grid-Feld** = Geister-Vorschau + SVG-Synergie-Linien (`+SP`/`−Ruhe`) + neue Tagessumme im Header → **2. Tap auf dasselbe Feld ODER expliziter „Platzieren (-X L)“-Button** bestätigt. Tap auf anderes Feld verschiebt Vorschau; „Abbrechen“ verwirft sie.
  - Analog für Katzen-Bewegung & aktive Fähigkeiten.
- **1 Gratis-Undo pro Tag:** Macht letzten Bauzug, Katzen-Zug oder Katzen-Aktiv-Einsatz rückgängig (Rerolls ausgeschlossen).
- **Desktop-Parität & Tastatur:** Pfeiltasten bewegen Grid-Fokus, `Enter`/`Space` wählt/bestätigt, `Esc` bricht ab, `Z` löst Undo aus, `1`/`2`/`3` wählt Bau-Karten, `M`/`W`/`J` wählt Mimi/Waldi/Jette. Sichtbare `:focus-visible`-Ringe!
- **Web Audio API (synthetisiert, 0 externe Sound-Dateien):** Sanfte Marimba/Kalimba-Noten beim Platzieren & steigende Tonleiter bei der Abend-Kaskade, dezentes Schnurr-Brummen bei „Tiefenentspannt“, **Mute-Toggle** prominent im Header (Start: entsperrt nach erstem User-Klick).
- **`prefers-reduced-motion`:** Respektiert System-Einstellung + eigener In-Game-Toggle (schaltet Partikel, Hüpf-Kaskade und Wackeln aus).
- **Katzen-Kommentare (1-Zeiler Sprechblasen/Toast):** Z. B. Mimi neben Kartonburg *„Wenn ich reinpass, sitz ich drin.“*, Waldi bei hoher Ruhe *„Pupsi genehmigt dieses Nickerchen.“*, Jette bei Konflikt *„Fischbude neben dem Sonnenplatz? Euer Ernst?“*, plus weitere kontextbezogene Sprüche!
- **Persistenz:** `localStorage` speichert aktiven Run (Resume nach Reload!) + Highscore-Liste (bester 7-Tage-Score, höchster Endlos-Tag, gewonnene Runs).
- **Kurzes In-Game-Regelblatt / Tutorial-Overlay** („Hilfe / Regeln“-Button), das auf Knopfdruck die 3 Katzen, 9 Gebäude-Synergien und Ressourcen klar erklärt.

---

## 8. Technischer Rahmen (für `Web-16`)
- **Stack:** React 19 + TypeScript + Vite (strict mode, saubere Trennung `src/game/` reine Logik vs. `src/components/` UI vs. `src/audio/` Web Audio).
- **Pfad:** `/workspace/katzenviertel/app/`
- **Tests (Vitest):** Umfassende Unit-Tests für `src/game/scoring.ts`, `src/game/engine.ts` (alle 9 Gebäude-Synergien, alle 3 Katzen-Passive/Aktive, Anti-Snowball-Caps, Paar-Ruhe-Deduplizierung, Kosten-Floor 2 L, Pfoten-Rabatt 1×/Tag, Undo-Ausschluss für Rerolls, alle 12 Upgrade-Karten, alle 8 Events, Draft-Seltenheits- & Pity-Regel, 7-Tage-Zielkurve & Endlosmodus).
- **Build & Check:** `npm test`, `npm run build` und `npx tsc --noEmit` müssen alle fehlerfrei grün sein.
