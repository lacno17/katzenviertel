export const SIZE = 6;

export interface Pos { x: number; y: number }

export type Tag = 'Ruhe' | 'Aktion' | 'Futter' | 'Aussicht';
export type Terrain = 'sonnenfenster' | 'hofbaum';
export type BuildingType =
  | 'sonnenplatz' | 'fensterbank' | 'kratzbaum' | 'fischbude' | 'kuschelhoehle'
  | 'kartonburg' | 'milchbar' | 'katzenminze' | 'dachgarten';

export interface BuildingDef {
  type: BuildingType;
  name: string;
  shortName: string;
  cost: number;
  tags: Tag[];
  baseSp: number;
  baseRuhe: number;
  income: number;
  positive: string;
  negative: string;
}

export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  sonnenplatz: { type: 'sonnenplatz', name: 'Sonnenplatz', shortName: 'Sonnenplatz', cost: 3, tags: ['Ruhe'], baseSp: 4, baseRuhe: 5, income: 0,
    positive: 'Neben Fensterbank, Sonnenfenster oder Hofbaum: +5 SP', negative: 'Neben Fischbude oder Katzenminze-Beet: −8 % Ruhe' },
  fensterbank: { type: 'fensterbank', name: 'Fensterbank', shortName: 'Fenster', cost: 4, tags: ['Aussicht'], baseSp: 5, baseRuhe: 0, income: 0,
    positive: 'Am Grid-Rand: +4 SP (1×). Neben Sonnenplatz oder Kratzbaum: +4 SP', negative: 'Neben anderer Fensterbank: −2 SP' },
  kratzbaum: { type: 'kratzbaum', name: 'Kratzbaum', shortName: 'Kratzbaum', cost: 4, tags: ['Aktion'], baseSp: 5, baseRuhe: 0, income: 0,
    positive: 'Neben Fischbude oder Kuschelhöhle: +5 SP. Pro [Aussicht]-Nachbar: +3 SP', negative: 'Neben Katzenminze-Beet: −5 % Ruhe, dafür +6 SP' },
  fischbude: { type: 'fischbude', name: 'Fischbude', shortName: 'Fischbude', cost: 5, tags: ['Futter'], baseSp: 3, baseRuhe: 0, income: 2,
    positive: 'Neben Kratzbaum oder Milchbar: +4 SP', negative: 'Neben Sonnenplatz oder Kuschelhöhle: −10 % Ruhe' },
  kuschelhoehle: { type: 'kuschelhoehle', name: 'Kuschelhöhle', shortName: 'Höhle', cost: 4, tags: ['Ruhe'], baseSp: 4, baseRuhe: 10, income: 0,
    positive: 'Keine [Aktion]- und keine [Futter]-Nachbarn: +8 SP (Stille Oase)', negative: 'Pro [Aktion]-Nachbar: −6 % Ruhe' },
  kartonburg: { type: 'kartonburg', name: 'Kartonburg', shortName: 'Kartonburg', cost: 2, tags: ['Aktion'], baseSp: 2, baseRuhe: 0, income: 0,
    positive: 'Pro benachbarter Kartonburg: +4 SP (max. 3×). Orthogonal neben Mimi: +6 SP', negative: 'Sommerregen Option A (ohne Architektin): ×0,5 SP' },
  milchbar: { type: 'milchbar', name: 'Milchbar', shortName: 'Milchbar', cost: 5, tags: ['Futter'], baseSp: 6, baseRuhe: 0, income: 1,
    positive: '+3 SP pro unterschiedlichem Tag unter den 4 Nachbarn (max. +12 SP)', negative: 'Neben zweiter Milchbar: −4 SP' },
  katzenminze: { type: 'katzenminze', name: 'Katzenminze-Beet', shortName: 'Minz-Beet', cost: 6, tags: ['Ruhe', 'Aktion'], baseSp: 7, baseRuhe: -5, income: 0,
    positive: 'Alle 4 orthogonalen Nachbar-Gebäude erhalten +3 SP (Zoomie-Kontrolle: +5 SP)', negative: 'Neben Sonnenplatz: −8 % Ruhe' },
  dachgarten: { type: 'dachgarten', name: 'Dachgarten-Turm', shortName: 'Dachgarten', cost: 7, tags: ['Aussicht'], baseSp: 8, baseRuhe: 5, income: 0,
    positive: '+2 SP für jedes [Ruhe]-Gebäude in gleicher Zeile & Spalte (max. +12 SP)', negative: 'Neben zweitem Dachgarten-Turm: −6 SP' },
};
export const BUILDING_TYPES = Object.keys(BUILDINGS) as BuildingType[];

export const TERRAIN: Record<Terrain, { name: string; shortName: string }> = {
  sonnenfenster: { name: 'Sonnenfenster', shortName: 'Sonne' },
  hofbaum: { name: 'Alter Hofbaum', shortName: 'Hofbaum' },
};

export type CatId = 'mimi' | 'waldi' | 'jette';
export const CAT_IDS: CatId[] = ['mimi', 'waldi', 'jette'];

export const CATS: Record<CatId, { name: string; role: string; passiveName: string; passive: string; activeName: string; active: string }> = {
  mimi: { name: 'Mimi', role: 'Entdeckerin · Ingwer-Weiß Bicolor',
    passiveName: 'Entdeckerdrang', passive: 'Jedes der 4 orthogonal benachbarten Gebäude erhält +1 SP pro unterschiedlichem Gebäudetyp unter Mimis Nachbarn (max. +3 SP je Nachbar).',
    activeName: 'Pfoten-Fund', active: 'Springt auf ein freies Feld. A: +3 L oder B: kostenlose Kartonburg auf diesem Feld. Zusätzlich ignorieren Mimis 4 Nachbarn heute alle negativen SP- und Ruhe-Mali.' },
  waldi: { name: 'Waldi', role: 'Genießerin & Strategin · Calico („Pupsi“)',
    passiveName: 'Sonnenanbeterin', passive: 'Das Gebäude unter Waldi zählt doppelt (×2, Cap ×2,0, ohne Jettes Aufschlag). Jedes angrenzende [Ruhe]-Gebäude bringt +5 % Ruhe.',
    activeName: 'Genießer-Nickerchen', active: 'Vergoldet ein Gebäude bis Tagesende: +2 L sofort und +10 % Ruhe.' },
  jette: { name: 'Jette', role: 'Die Chefin & Taktikerin · Torbie/Caliby',
    passiveName: 'Revier-Kommando', passive: 'Alle Gebäude in Jettes Zeile oder Spalte erhalten +25 % auf ihre positiven Nachbarschafts-Boni (auch das Gebäude unter ihr).',
    activeName: 'Chef-Umplanung', active: 'Tauscht kostenlos die Positionen von 2 gebauten Gebäuden. Katzen bleiben auf ihrem Feld sitzen.' },
};

export type Tier = 'common' | 'uncommon' | 'rare';
export const TIER_LABEL: Record<Tier, string> = { common: 'Gewöhnlich', uncommon: 'Ungewöhnlich', rare: 'Selten' };
export type UpgradeId =
  | 'goldene' | 'schatzkarte' | 'rabatt' | 'sparbuch' | 'architektin' | 'portion'
  | 'samtpfoten' | 'zoomie' | 'hecken' | 'flausch' | 'doppel' | 'konzert';

export const UPGRADES: Record<UpgradeId, { id: UpgradeId; name: string; tier: Tier; archetype: string; text: string }> = {
  goldene: { id: 'goldene', name: 'Goldene Morgenstunde', tier: 'common', archetype: 'Ruhe/Genuss', text: 'Alle Sonnenplätze & Fensterbänke geben +3 SP und +3 % Ruhe.' },
  schatzkarte: { id: 'schatzkarte', name: 'Mimis Schatzkarte', tier: 'common', archetype: 'Katzen', text: 'Mimis Pfoten-Fund (A) gibt +5 L statt +3 L, und Mimi darf 2×/Tag umziehen.' },
  rabatt: { id: 'rabatt', name: 'Pfoten-Rabatt', tier: 'common', archetype: 'Katzen', text: 'Das erste Gebäude pro Tag direkt neben einer Katze kostet 1 L weniger (min. 2 L, max. 1×/Tag).' },
  sparbuch: { id: 'sparbuch', name: 'Leckerli-Sparbuch', tier: 'common', archetype: 'Ökonomie', text: 'Am Abend je 2 ungenutzte Leckerli +1 SP (max. +8 SP/Tag).' },
  architektin: { id: 'architektin', name: 'Karton-Architektin', tier: 'uncommon', archetype: 'Cluster', text: 'Kartonburgen zählen zusätzlich als [Ruhe] und verlieren bei Regen keine SP.' },
  portion: { id: 'portion', name: 'Doppelte Portion', tier: 'uncommon', archetype: 'Ökonomie', text: 'Steht mindestens 1 [Futter]-Gebäude: +1 Leckerli/Tag extra (einmal pro Tag).' },
  samtpfoten: { id: 'samtpfoten', name: 'Samtpfoten-Ruhe', tier: 'uncommon', archetype: 'Ruhe/Genuss', text: '„Tiefenentspannt“ (×1,5 SP) schon ab 65 % statt 75 % Ruhe.' },
  zoomie: { id: 'zoomie', name: 'Zoomie-Kontrolle', tier: 'uncommon', archetype: 'Cluster/Aktion', text: 'Katzenminze-Beete nur noch −2 % Ruhe; ihr Nachbar-Bonus steigt auf +5 SP.' },
  hecken: { id: 'hecken', name: 'Schalldichte Hecken', tier: 'uncommon', archetype: 'Vielfalt', text: 'Ruhe-Abzüge zwischen [Ruhe] und [Futter] halbiert; jedes [Ruhe]-Gebäude neben [Futter] erhält +2 SP.' },
  flausch: { id: 'flausch', name: 'Waldis Flausch-Aura', tier: 'rare', archetype: 'Ruhe/Genuss', text: 'Waldis ×2 bleibt; zusätzlich erhalten alle angrenzenden [Ruhe]-Gebäude +3 SP.' },
  doppel: { id: 'doppel', name: 'Jettes Doppel-Kommando', tier: 'rare', archetype: 'Katzen', text: 'Jettes Revier-Kommando wirkt auf Zeile UND Spalte. Dafür darf Jette nur alle 2 Tage umziehen.' },
  konzert: { id: 'konzert', name: 'Dreier-Schnurr-Konzert', tier: 'rare', archetype: 'Katzen', text: 'Stehen alle 3 Katzen orthogonal zusammenhängend: +10 SP und +5 % Ruhe.' },
};
export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[];

export type EventId = 'sonnenstrahl' | 'sommerregen' | 'paket' | 'besuch' | 'fischmarkt' | 'staubsauger' | 'tauben' | 'vollmond';
export type Choice = 'A' | 'B';

export const EVENTS: Record<EventId, { id: EventId; name: string; icon: string; a: string; b: string; bCost: number }> = {
  sonnenstrahl: { id: 'sonnenstrahl', name: 'Sonnenstrahl-Welle', icon: '🌤️', bCost: 0,
    a: 'Gebäude in der goldenen Zeile heute ×1,5 SP, dafür −2 L.', b: '+4 L sofort, kein Zeilen-Bonus.' },
  sommerregen: { id: 'sommerregen', name: 'Sommerregen', icon: '🌧️', bCost: 3,
    a: '[Ruhe]-Gebäude heute +5 SP & +5 % Ruhe, aber [Aussicht] & Kartonburgen ×0,5 SP.', b: 'Regendächer spannen (3 L): kein Malus, alle Gebäude heute +2 SP.' },
  paket: { id: 'paket', name: 'Paketlieferung', icon: '🚚', bCost: 0,
    a: '2 kostenlose Kartonburgen auf freien Feldern, heute −5 % Ruhe.', b: '+4 L sofort, keine Kartons.' },
  besuch: { id: 'besuch', name: 'Besuch von Freunden', icon: '👋', bCost: 0,
    a: 'Streicheln lassen: +15 SP heute & +2 L sofort, aber −15 % Ruhe.', b: 'Unterm Sofa verstecken: +15 % Ruhe, heute nur 2 Bau-Karten.' },
  fischmarkt: { id: 'fischmarkt', name: 'Fischmarkt-Tag', icon: '🐠', bCost: 0,
    a: '[Futter]-Gebäude heute ×2 SP & +1 L pro [Futter]-Gebäude (max. +3 L), aber −10 % Ruhe.', b: 'Kostprobe: +3 L sofort & +5 % Ruhe.' },
  staubsauger: { id: 'staubsauger', name: 'Staubsauger-Alarm!', icon: '🧹', bCost: 0,
    a: 'Aushalten: Gebäude in der 2×2-Zone geben 0 SP & −10 % Ruhe, dafür +5 L.', b: 'Jette verjagt ihn: Jettes Aktiv-Fähigkeit heute verbraucht, +10 % Ruhe.' },
  tauben: { id: 'tauben', name: 'Tauben-Schwärme', icon: '🐦', bCost: 0,
    a: 'Schnatter-Konzert: [Aussicht]-Gebäude heute +6 SP, aber −8 % Ruhe.', b: 'Vorhänge zu: +10 % Ruhe, [Aussicht]-Gebäude zählen nur ihre Basis-SP.' },
  vollmond: { id: 'vollmond', name: 'Vollmond-Zoomies', icon: '🌕', bCost: 4,
    a: '[Aktion]-Gebäude heute ×2 SP, aber −20 % Ruhe.', b: 'Leckerli-Ablenkung (4 L): alle 3 Katzen erhalten heute eine 2. Aktiv-Nutzung.' },
};
export const EVENT_IDS = Object.keys(EVENTS) as EventId[];

export const TARGETS = [25, 45, 65, 85, 120, 150, 180];
export const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const targetForDay = (day: number): number => (day <= 7 ? TARGETS[day - 1] : 180 + 35 * (day - 7));
export const weekday = (day: number): string => WEEKDAYS[(day - 1) % 7];

export const inBounds = (p: Pos) => p.x >= 0 && p.y >= 0 && p.x < SIZE && p.y < SIZE;
export const same = (a: Pos, b: Pos) => a.x === b.x && a.y === b.y;
export const adjacent = (a: Pos, b: Pos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
export const key = (p: Pos) => p.y * SIZE + p.x;
export const posOf = (k: number): Pos => ({ x: k % SIZE, y: Math.floor(k / SIZE) });
export const ALL_POS: Pos[] = Array.from({ length: SIZE * SIZE }, (_, i) => posOf(i));
export const neighbors = (p: Pos): Pos[] =>
  [{ x: p.x, y: p.y - 1 }, { x: p.x + 1, y: p.y }, { x: p.x, y: p.y + 1 }, { x: p.x - 1, y: p.y }].filter(inBounds);
