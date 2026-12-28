import { adjacent, type BuildingType, type CatId, type Pos } from '../game/data';
import { buildingAt, type ScoreResult } from '../game/scoring';
import type { GameState } from '../game/state';

export interface Comment { cat: CatId; text: string }

const BUILD_LINES: Record<BuildingType, Comment> = {
  sonnenplatz: { cat: 'waldi', text: 'Sonne auf dem Bauch. Perfekt.' },
  fensterbank: { cat: 'jette', text: 'Von hier sehe ich jede Taube.' },
  kratzbaum: { cat: 'jette', text: 'Endlich was für meine Krallen.' },
  fischbude: { cat: 'mimi', text: 'Riecht nach Nachschub für morgen!' },
  kuschelhoehle: { cat: 'waldi', text: 'Bitte nicht wecken vor dem Abend.' },
  kartonburg: { cat: 'mimi', text: 'Ein Karton! Ich komm gleich vorbei.' },
  milchbar: { cat: 'waldi', text: 'Ein Schlückchen wäre jetzt nett.' },
  katzenminze: { cat: 'mimi', text: 'Ohhh, was wackelt denn da so schön?' },
  dachgarten: { cat: 'jette', text: 'Gute Übersicht. Alles unter Kontrolle.' },
};

export function buildComment(s: GameState, type: BuildingType, p: Pos, score: ScoreResult): Comment {
  if (type === 'kartonburg' && adjacent(s.cats.mimi, p)) return { cat: 'mimi', text: 'Wenn ich reinpass, sitz ich drin.' };
  const conflict = score.links.find((l) => l.label === 'Ruhe-Konflikt' && ((l.from.x === p.x && l.from.y === p.y) || (l.to.x === p.x && l.to.y === p.y)));
  if (conflict) {
    const pair = [buildingAt(s, conflict.from)?.type, buildingAt(s, conflict.to)?.type];
    if (pair.includes('fischbude') && pair.includes('sonnenplatz')) return { cat: 'jette', text: 'Fischbude neben dem Sonnenplatz? Euer Ernst?' };
    return { cat: 'jette', text: 'Diese Nachbarschaft stinkt mir gewaltig.' };
  }
  if (score.ruhe >= score.threshold) return { cat: 'waldi', text: 'Pupsi genehmigt dieses Nickerchen.' };
  return BUILD_LINES[type];
}

export function catComment(s: GameState, cat: CatId, active: boolean, score: ScoreResult): Comment {
  if (active) {
    if (cat === 'mimi') return { cat, text: 'Schau mal, was ich gefunden hab!' };
    if (cat === 'waldi') return { cat, text: 'Genau hier bleibe ich liegen.' };
    return { cat, text: 'So steht das viel vernünftiger.' };
  }
  if (cat === 'mimi') {
    const near = s.buildings.some((b) => b.type === 'kartonburg' && adjacent(b, s.cats.mimi));
    return { cat, text: near ? 'Wenn ich reinpass, sitz ich drin.' : 'Neuer Platz, neue Gerüche!' };
  }
  if (cat === 'waldi') {
    if (score.ruhe >= score.threshold) return { cat, text: 'Pupsi genehmigt dieses Nickerchen.' };
    return { cat, text: buildingAt(s, s.cats.waldi) ? 'Hier ist es genau richtig warm.' : 'Hier ist ja gar nichts zum Drauflegen.' };
  }
  return { cat, text: 'Neues Revier-Kommando steht.' };
}

export function eveningComment(score: ScoreResult, hit: boolean): Comment {
  if (!hit) return { cat: 'jette', text: 'Knapp daneben. Morgen planen wir schärfer.' };
  if (score.ruhe >= score.threshold) return { cat: 'waldi', text: 'Pupsi genehmigt dieses Nickerchen.' };
  if (score.ruhe < 40) return { cat: 'jette', text: 'Ziemlich unruhig heute — nächstes Mal mehr Ruhe!' };
  return { cat: 'mimi', text: 'Super Tag! Was entdecken wir morgen?' };
}
