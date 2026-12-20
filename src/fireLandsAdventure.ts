import { spendCoins } from './coinWallet.ts';
import type { WorkshopProgress } from './fireWorkshop.ts';
import { FIRE_LAVA_MASK } from './fireLandsLavaMask.ts';
import { FIRE_LANDS_ART_SCALE as scale, isFireLandsWalkable } from './fireLandsNavigation.ts';

/** Map coordinates below refer to the unchanged 1400 × 1050 illustration. */
export const FIRE_CACHES = [
  { id: 'pueblo', name: 'Suministros del poblado', x: 461, y: 660, units: 3, rest: true },
  { id: 'mineros', name: 'Alijo de los mineros', x: 906, y: 800, units: 3, rest: true },
  { id: 'vigia', name: 'Arcón de la atalaya', x: 1189, y: 521, units: 3, rest: true },
  { id: 'refugio', name: 'Refugio de la encrucijada', x: 660, y: 320, units: 2, rest: true },
  { id: 'saliente', name: 'Arcón del saliente', x: 288, y: 334, units: 2, rest: true },
  { id: 'portal', name: 'Reserva del portal', x: 1188, y: 225, units: 2, rest: false }
] as const;

/** The forge sprite stands at 467,598; interact from the clear ground below it. */
export const FIRE_PULSE_FORGE = { x: 467, y: 608, reach: 13, price: 20 };
export const FIRE_PULSE_COOLDOWN_MS = 2600;

export const FIRE_VOLCANO_ENTRY = { x: 282, y: 279 };
export const FIRE_VOLCANO_RETURN = { x: 283, y: 312 };
export const FIRE_ONWARD_PORTAL = { x: 1215, y: 211 };

export const FIRE_ADVENTURE_REGISTRY_PREFIX = "arkanis.fireLands.";

export type FireCache = typeof FIRE_CACHES[number];
export type FireCacheId = FireCache['id'];

export interface FireFrostTile {
  readonly x: number;
  readonly y: number;
  readonly halfWidth: number;
  readonly halfHeight: number;
}

export interface FireAdventureProgress {
  tiles: number;
  placedTiles: FireFrostTile[];
  opened: FireCacheId[];
  usedCacheRecoveries: FireCacheId[];
  checkpoint?: FireCacheId;
  workshop?: WorkshopProgress;
  forgePulseOwned?: boolean;
}

export const newFireAdventure = (): FireAdventureProgress => ({ tiles: 0, placedTiles: [], opened: [], usedCacheRecoveries: [] });

export function buyFireForgePulse(state: FireAdventureProgress): 'bought' | 'owned' | 'short' {
  if (state.forgePulseOwned) return 'owned';
  if (!spendCoins(FIRE_PULSE_FORGE.price)) return 'short';
  state.forgePulseOwned = true;
  return 'bought';
}

export function collectFireCache(state: FireAdventureProgress, cache: FireCache): boolean {
  if (state.opened.includes(cache.id)) return false;
  state.opened.push(cache.id);
  state.tiles += cache.units;
  if (cache.rest) state.checkpoint = cache.id;
  return true;
}

/** The initial supply claim and the later recovery are separate, per chest. */
export function hasFireCacheRecovery(state: FireAdventureProgress, cache: FireCache): boolean {
  return cache.rest && state.opened.includes(cache.id) && !state.usedCacheRecoveries.includes(cache.id);
}

export function useFireCacheRecovery(state: FireAdventureProgress, cache: FireCache, energy: number): boolean {
  if (!Number.isFinite(energy) || energy >= 100 || !hasFireCacheRecovery(state, cache)) return false;
  state.usedCacheRecoveries.push(cache.id);
  state.checkpoint = cache.id;
  return true;
}

const HALF_WIDTH = 18;
const HALF_HEIGHT = 10;
const onGround = (x: number, y: number) => isFireLandsWalkable(x*scale,y*scale);

export function isFireLavaCrack(x: number, y: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  const col = Math.round(x);
  const spans = FIRE_LAVA_MASK[Math.round(y)];
  if (spans) for (let i=0; i<spans.length; i+=2) {
    if (col < spans[i]) break;
    if (col < spans[i+1]) return true;
  }
  return false;
}

export function isOnFireFrostTile(tile: FireFrostTile, x: number, y: number): boolean {
  return Math.abs(x-tile.x)/tile.halfWidth + Math.abs(y-tile.y)/tile.halfHeight <= 1;
}

export function damagingFireFissure(state: FireAdventureProgress, x: number, y: number): boolean {
  return isFireLavaCrack(x,y) && !state.placedTiles.some(tile => isOnFireFrostTile(tile,x,y));
}

function stableTile(x: number, y: number): boolean {
  if (!onGround(x,y)) return false;
  // Require continuous solid support under the diamond. Very near a wall
  // a smaller temporary search does not teleport the result past the player.
  for (const [dx,dy] of [[-HALF_WIDTH,0],[HALF_WIDTH,0],[0,-HALF_HEIGHT],[0,HALF_HEIGHT]]) {
    for (const step of [0.35,0.65,0.9]) if (!onGround(x+dx*step,y+dy*step)) return false;
  }
  return true;
}

const crossingAxes = Array.from({length: 8}, (_,i) => [Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);
const hasSafeCrossing = (x: number,y: number) => crossingAxes.some(([dx,dy]) => [-1,1].every(sign => {
  const rim = 1/(Math.abs(dx)/HALF_WIDTH+Math.abs(dy)/HALF_HEIGHT);
  for(let step=1;step<=Math.ceil(rim)+3;step++) {
    const vx=sign*step*dx,vy=sign*step*dy;
    if(!onGround(x+vx,y+vy))return false;
    if(step>rim && isFireLavaCrack(x+vx,y+vy)) return false;
  }
  return true;
}));

// Feasibility depends only on immutable terrain; cache checks when walking
// along a crack and evaluating its action prompt repeatedly.
const supportCache = new Uint8Array(1400*1050);
function supportsFireTile(x:number,y:number): boolean {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x<0 || x>=1400 || y<0 || y>=1050) return false;
  const index = y*1400+x;
  if (!supportCache[index]) {
    supportCache[index] = stableTile(x,y) && hasSafeCrossing(x,y) ? 1 : 2;
  }
  return supportCache[index] === 1;
}

function hasDirectGround(x: number, y: number, tx: number, ty: number): boolean {
  const count = Math.ceil(Math.hypot(tx-x,ty-y)/2);
  for(let i=1;i<count;i++) if(!onGround(x+(tx-x)*i/count,y+(ty-y)*i/count)) return false;
  return true;
}

function tileAlreadyCovers(state: FireAdventureProgress, x: number, y: number): boolean {
  return state.placedTiles.some(tile => isOnFireFrostTile(tile,x,y));
}

/** Find the nearest *uncovered* hot art pixel that can hold a tile and be
 * reached directly on the same platform. Does not spend/check inventory.
 * Nearby alternatives remain local; an obstruction never snaps to a remote
 * predefined position. */
export function findFireTilePlacement(
  state: FireAdventureProgress, x: number, y: number, maxDistance: number
): FireFrostTile | undefined {
  if (!Number.isFinite(maxDistance) || maxDistance < 0 || !onGround(x,y)) return;
  if (tileAlreadyCovers(state,x,y)) return; // walk off an existing tile before using another
  const max2 = maxDistance*maxDistance;
  const left = Math.ceil(x-maxDistance), right = Math.floor(x+maxDistance);
  const candidates: { x:number; y:number; d2:number }[] = [];
  let nearestHot2 = Infinity;
  for (let row=Math.ceil(y-maxDistance);row<=y+maxDistance;row++) {
    const spans=FIRE_LAVA_MASK[row];
    if (!spans) continue;
    const dy2=(row-y)**2;
    for (let i=0;i<spans.length;i+=2) {
      if (spans[i]>right) break;
      for(let col=Math.max(left,spans[i]);col<=Math.min(right,spans[i+1]-1);col++){
        const d2=dy2+(col-x)**2;
        if(d2>max2)continue;
        nearestHot2=Math.min(nearestHot2,d2);
        candidates.push({x:col,y:row,d2});
      }
    }
  }
  // Standing on or beside a protected crossing should not spend a second
  // tile on an unrelated vein. Step along the uncovered seam to place more.
  const local2 = (Math.sqrt(nearestHot2)+7)**2;
  candidates.sort((a,b)=>a.d2-b.d2);
  for (const candidate of candidates) {
    if (candidate.d2>local2) break;
    const {x:tx,y:ty}=candidate;
    if (!tileAlreadyCovers(state,tx,ty) && supportsFireTile(tx,ty) && hasDirectGround(x,y,tx,ty)) {
      return { x:tx,y:ty,halfWidth:HALF_WIDTH,halfHeight:HALF_HEIGHT };
    }
  }
}

export function placeFireTile(state: FireAdventureProgress, tile: FireFrostTile): boolean {
  if (state.tiles<1 || !isFireLavaCrack(tile.x,tile.y) || !supportsFireTile(tile.x,tile.y)
    || tileAlreadyCovers(state,tile.x,tile.y)) return false;
  state.placedTiles.push({x:tile.x,y:tile.y,halfWidth:HALF_WIDTH,halfHeight:HALF_HEIGHT});
  state.tiles--;
  return true;
}
