/** Coordinates follow the unchanged Fire Lands illustration (1400 × 1050).
 * A fissure is a set of continuous, hand-traced hot veins; the installed tile
 * shields only its own ground-level diamond, not the rest of the vein.
 */
export const FIRE_FISSURES = [
  { id: 'pueblo-oeste', name: 'Umbral del poblado', x: 388, y: 702, halfWidth: 17, halfHeight: 8, hotRadius: 4.2,
    lines: [[[380, 670], [393, 672], [389, 679], [390, 686], [398, 695], [392, 700], [389, 709], [378, 717], [371, 722], [368, 729], [357, 732]],
      [[371, 722], [387, 722], [401, 724], [410, 733], [411, 740], [426, 748], [423, 752], [410, 761]],
      [[390, 686], [405, 686], [413, 689]]] },
  { id: 'pueblo-este', name: 'Salida de las fraguas', x: 603, y: 693, halfWidth: 17, halfHeight: 8, hotRadius: 3.8,
    lines: [[[553, 730], [571, 722], [582, 715], [590, 708], [583, 704], [592, 700], [607, 694], [612, 690], [618, 693], [625, 695]],
      [[582, 715], [580, 725], [592, 733]]] },
  { id: 'cantera', name: 'Cantera de basalto', x: 968, y: 778, halfWidth: 18, halfHeight: 9, hotRadius: 4.1,
    lines: [[[941, 721], [959, 723], [980, 728], [994, 734], [1006, 742], [1012, 749], [993, 760], [985, 766], [975, 769], [968, 778], [958, 784], [953, 790], [942, 798], [945, 807], [938, 814], [924, 822]],
      [[975, 769], [963, 771], [951, 775]], [[958, 784], [976, 783], [983, 777]],
      [[942, 798], [930, 801], [922, 805]]] },
  { id: 'puente-oriental', name: 'Senda de los mineros', x: 1066, y: 720, halfWidth: 17, halfHeight: 8, hotRadius: 4.0,
    lines: [[[1091, 684], [1084, 701], [1078, 705], [1075, 712], [1070, 715], [1066, 722], [1052, 727], [1073, 729], [1087, 733], [1099, 738], [1117, 741], [1127, 748], [1141, 752]],
      [[1084, 701], [1090, 707], [1100, 702], [1107, 692], [1119, 696], [1137, 694]],
      [[1075, 712], [1085, 716], [1080, 721]]] },
  { id: 'vigia', name: 'Atalaya de las brasas', x: 1065, y: 514, halfWidth: 18, halfHeight: 9, hotRadius: 3.8,
    lines: [[[1049, 530], [1059, 520], [1071, 512], [1081, 506], [1087, 496], [1103, 490], [1112, 483]],
      [[1087, 496], [1078, 489], [1068, 492], [1059, 489], [1053, 479]]] },
  { id: 'central', name: 'Encrucijada', x: 786, y: 390, halfWidth: 17, halfHeight: 8, hotRadius: 4.0,
    lines: [[[745, 402], [753, 391], [767, 392], [777, 394], [791, 389], [802, 386], [810, 380], [823, 379], [835, 369]],
      [[767, 392], [773, 402], [769, 412], [779, 420]], [[810, 380], [816, 370], [809, 363]],
      [[753, 391], [744, 385]]] },
  { id: 'volcan', name: 'Ladera del volcán', x: 443, y: 230, halfWidth: 14, halfHeight: 10, hotRadius: 5.2,
    lines: [[[414, 216], [423, 220], [432, 224], [440, 229], [450, 234], [462, 239], [469, 241]]] }
] as const;

export const FIRE_CACHES = [
  { id: 'pueblo', name: 'Suministros del poblado', x: 461, y: 660, units: 3, rest: true },
  { id: 'mineros', name: 'Alijo de los mineros', x: 906, y: 800, units: 2, rest: true },
  { id: 'vigia', name: 'Arcón de la atalaya', x: 1189, y: 521, units: 2, rest: true },
  { id: 'portal', name: 'Reserva del portal', x: 1167, y: 244, units: 1, rest: false }
] as const;

export const FIRE_VOLCANO_ENTRY = { x: 282, y: 279 };
export const FIRE_VOLCANO_RETURN = { x: 283, y: 312 };
export const FIRE_ONWARD_PORTAL = { x: 1215, y: 211 };

export const FIRE_ADVENTURE_REGISTRY_PREFIX = "arkanis.fireLands.";

export type FireFissure = typeof FIRE_FISSURES[number];
export type FireFissureId = FireFissure['id'];
export type FireCache = typeof FIRE_CACHES[number];
export type FireCacheId = FireCache['id'];

export interface FireAdventureProgress {
  tiles: number;
  sealed: FireFissureId[];
  opened: FireCacheId[];
  checkpoint?: FireCacheId;
}

export const newFireAdventure = (): FireAdventureProgress => ({ tiles: 0, sealed: [], opened: [] });

export function collectFireCache(state: FireAdventureProgress, cache: FireCache): boolean {
  if (state.opened.includes(cache.id)) return false;
  state.opened.push(cache.id);
  state.tiles += cache.units;
  if (cache.rest) state.checkpoint = cache.id;
  return true;
}

export function sealFireFissure(state: FireAdventureProgress, fissure: FireFissure): boolean {
  if (state.tiles < 1 || state.sealed.includes(fissure.id)) return false;
  state.tiles -= 1;
  state.sealed.push(fissure.id);
  return true;
}

function distanceToSegmentSquared(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const projection = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return (x - (ax + dx * projection)) ** 2 + (y - (ay + dy * projection)) ** 2;
}

export function isOnFireFrostTile(fissure: FireFissure, x: number, y: number): boolean {
  return Math.abs(x - fissure.x) / fissure.halfWidth
    + Math.abs(y - fissure.y) / fissure.halfHeight <= 1;
}

export function isInsideFireFissure(fissure: FireFissure, x: number, y: number): boolean {
  const radiusSquared = fissure.hotRadius ** 2;
  for (const line of fissure.lines) {
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1];
      const [bx, by] = line[i];
      if (distanceToSegmentSquared(x, y, ax, ay, bx, by) <= radiusSquared) return true;
    }
  }
  return false;
}

export function damagingFireFissure(state: FireAdventureProgress, x: number, y: number): FireFissure | undefined {
  return FIRE_FISSURES.find(fissure =>
    isInsideFireFissure(fissure, x, y)
      && !(state.sealed.includes(fissure.id) && isOnFireFrostTile(fissure, x, y))
  );
}

export function canEnterFireVolcano(state: FireAdventureProgress): boolean {
  return FIRE_FISSURES.every(fissure => state.sealed.includes(fissure.id));
}
