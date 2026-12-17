/** Coordinates follow the unchanged Fire Lands illustration (1400 × 1050).
 * A fissure's walkable diamond and the frost tile have the same footprint.
 */
export const FIRE_FISSURES = [
  { id: 'pueblo-oeste', name: 'Umbral del poblado', x: 390, y: 704, halfWidth: 17, halfHeight: 8, line: [[393, 697], [389, 703], [382, 708]] },
  { id: 'pueblo-este', name: 'Salida de las fraguas', x: 603, y: 693, halfWidth: 17, halfHeight: 8, line: [[611, 690], [603, 693], [594, 699]] },
  { id: 'cantera', name: 'Cantera de basalto', x: 968, y: 778, halfWidth: 18, halfHeight: 9, line: [[970, 773], [968, 778], [960, 784]] },
  { id: 'puente-oriental', name: 'Senda de los mineros', x: 1066, y: 720, halfWidth: 17, halfHeight: 8, line: [[1070, 715], [1066, 720], [1063, 726]] },
  { id: 'vigia', name: 'Atalaya de las brasas', x: 1055, y: 503, halfWidth: 18, halfHeight: 9, line: [[1045, 508], [1054, 506], [1063, 501]] },
  { id: 'central', name: 'Encrucijada', x: 786, y: 390, halfWidth: 17, halfHeight: 8, line: [[796, 385], [788, 390], [780, 394]] },
  { id: 'volcan', name: 'Ladera del volcán', x: 357, y: 281, halfWidth: 17, halfHeight: 8, line: [[347, 278], [355, 282], [365, 284]] }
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

export function isInsideFireFissure(fissure: FireFissure, x: number, y: number): boolean {
  return Math.abs(x - fissure.x) / fissure.halfWidth
    + Math.abs(y - fissure.y) / fissure.halfHeight <= 1;
}

export function damagingFireFissure(state: FireAdventureProgress, x: number, y: number): FireFissure | undefined {
  return FIRE_FISSURES.find(fissure =>
    !state.sealed.includes(fissure.id) && isInsideFireFissure(fissure, x, y)
  );
}

export function canEnterFireVolcano(state: FireAdventureProgress): boolean {
  return FIRE_FISSURES.every(fissure => state.sealed.includes(fissure.id));
}
