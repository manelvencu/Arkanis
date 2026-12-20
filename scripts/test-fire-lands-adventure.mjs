import assert from 'node:assert/strict';
import {
  FIRE_CACHES, FIRE_VOLCANO_ENTRY, FIRE_VOLCANO_RETURN, FIRE_ONWARD_PORTAL,
  newFireAdventure, collectFireCache, hasFireCacheRecovery, useFireCacheRecovery, findFireTilePlacement, placeFireTile,
  damagingFireFissure, isFireLavaCrack, isOnFireFrostTile
} from '../src/fireLandsAdventure.ts';
import { isFireLandsWalkable, FIRE_LANDS_ART_SCALE as scale } from '../src/fireLandsNavigation.ts';

const walk = (x,y) => isFireLandsWalkable(x*scale,y*scale);
const run = newFireAdventure();
// The spot circled in Manel's report is a hot branch, not the old fixed
// anchor (388,702). Testing from either side follows the nearby painted crack.
assert(isFireLavaCrack(390,686));
assert(damagingFireFissure(run,390,686));
const west = findFireTilePlacement(run,380,685,22);
const east = findFireTilePlacement(run,403,685,22);
assert(west && east);
assert(west.x < east.x);
assert(Math.hypot(west.x-380,west.y-685) <= 5, 'place beside the player, not at the old anchor');
assert(!placeFireTile(run,west), 'find an interaction even with an empty inventory');
assert(collectFireCache(run,FIRE_CACHES[0]));
assert(!collectFireCache(run,FIRE_CACHES[0]));
assert.equal(run.checkpoint,FIRE_CACHES[0].id);
assert(placeFireTile(run,west));
assert.deepEqual(run.placedTiles,[west]);
assert.equal(run.tiles,FIRE_CACHES[0].units-1);
assert(isOnFireFrostTile(west,west.x,west.y));
assert(!damagingFireFissure(run,west.x,west.y));
assert(!placeFireTile(run,west), 'duplicates must not consume resources');
assert.equal(findFireTilePlacement(run,west.x,west.y,22),undefined,'no accidental double placement on protected ground');
assert(damagingFireFissure(run,394,705), 'remaining painted branch still burns');
assert(placeFireTile(run,east), 'a second distinct part of the same network can be covered');
assert.equal(run.tiles,FIRE_CACHES[0].units-2);
assert(!placeFireTile(run,{...west,x:461,y:660}), 'cold ground is not a valid placement');
assert(!placeFireTile(run,{...west,x:320,y:420}), 'never place in the lava sea');
assert.equal(run.tiles,FIRE_CACHES[0].units-2);
assert.equal(findFireTilePlacement(run,461,660,12),undefined);

// The scanner reaches every inhabited platform rather than only seven dots.
for (const [x,y] of [[968,778],[1066,720],[1070,518],[770,290],[1175,253],[443,229]]) {
  assert(isFireLavaCrack(x,y), `painted creek at ${x},${y} should burn`);
  assert(findFireTilePlacement(newFireAdventure(),x,y,22), `usable tile on painted creek at ${x},${y}`);
}
// Entry route, timber bridges incl. their gold edging, and stair tread are cool.
for (const [x,y] of [[16,738],[185,788],[275,749],[273,740],[710,711],[1045,589],[941,418],
    [540,254],[850,287],[957,274],[1105,231],[1215,211]]) {
  assert(!isFireLavaCrack(x,y), `ordinary route must not burn at ${x},${y}`);
}
// Five manually reviewed cold areas on the damage overlay, including
// the two independent specks below the vertical bridge. No damage and no
// local hot sample in the exact former false-positive bounding boxes.
for (const [x0,y0,x1,y1] of [
  [221,780,230,790], [447,629,453,634], [508,572,512,575],
  [730,294,734,297], [1050,647,1055,650], [1029,648,1037,653]
]) for (let y=y0;y<=y1;y++) for (let x=x0;x<=x1;x++) {
  assert(!isFireLavaCrack(x,y), `reviewed cold ground at ${x},${y}`);
  assert(!damagingFireFissure(newFireAdventure(),x,y));
}
const stock = newFireAdventure();
assert.equal(FIRE_CACHES.length, 6);
assert.equal(FIRE_CACHES.filter(c => c.rest).reduce((n,c)=>n+c.units,0), 13);
for(const c of FIRE_CACHES) {
  assert(walk(c.x,c.y), c.id+' cache must have ground support');
  assert(!isFireLavaCrack(c.x,c.y), c.id+' cache must be on cool ground');
  assert(collectFireCache(stock,c));
  assert(!collectFireCache(stock,c));
}
assert.equal(stock.tiles,15,'all finite inventory exactly once');
assert.equal(stock.checkpoint,'saliente','portal reserve must not reset the safe checkpoint');
// Each resting chest supports one useful heal after the initial tile claim.
const [village, miners] = FIRE_CACHES;
const reserve = FIRE_CACHES.find(cache=>cache.id==='portal');
const ledge = FIRE_CACHES.find(cache=>cache.id==='saliente');
for(let dy=-9;dy<=9;dy++)for(let dx=-9;dx<=9;dx++) {
  const x=ledge.x+dx,y=ledge.y+dy;
  assert(walk(x,y)&&!isFireLavaCrack(x,y),'the ledge chest and its immediate approach must be on solid, dry rock');
}
assert(!walk(ledge.x,ledge.y+17),'the cliff stays blocked below the new chest');
const recovery = newFireAdventure();
assert(!useFireCacheRecovery(recovery, village, 30), 'cannot use the second reward before opening');
assert(collectFireCache(recovery, village));
assert(hasFireCacheRecovery(recovery, village));
assert(!useFireCacheRecovery(recovery, village, 100), 'full energy does not waste the heal');
assert(hasFireCacheRecovery(recovery, village));
assert(useFireCacheRecovery(recovery, village, 30));
assert(!hasFireCacheRecovery(recovery, village));
assert(!useFireCacheRecovery(structuredClone(recovery), village, 35), 'scene re-entry cannot grant a third use');
assert(collectFireCache(recovery, miners));
assert(useFireCacheRecovery(recovery, miners, 55), 'recoveries are tracked independently');
assert.equal(recovery.checkpoint, miners.id);
assert(collectFireCache(recovery, reserve));
assert(!hasFireCacheRecovery(recovery, reserve), 'the portal supply reserve is not a rest point');
assert(!useFireCacheRecovery(recovery, reserve, 10));
assert.equal(recovery.checkpoint, miners.id);
assert.equal(recovery.tiles, village.units+miners.units+reserve.units, 'recuperar energía no duplica losetas');

for (const point of [FIRE_VOLCANO_ENTRY,FIRE_VOLCANO_RETURN,FIRE_ONWARD_PORTAL]) {
  assert(walk(point.x,point.y), 'transition point must be on walkable ground');
}

// A tile chosen by the player opens a real passage from the bridge bank to
// the chamber bank. There is no sealing list or mandatory number of tiles.
const canCrossSeam = state => {
  const pitch=1, cols=95, rows=85, x0=398,y0=196, start=[480,231];
  const i0=(start[1]-y0)*cols+start[0]-x0;
  const seen=new Uint8Array(cols*rows), queue=[i0];
  seen[i0]=1;
  for(let i=0;i<queue.length;i++) {
    const p=queue[i],x=p%cols,y=Math.floor(p/cols);
    if(x+x0<410&&y+y0>253)return true;
    for(const [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]) {
      const idx=b*cols+a,X=a*pitch+x0,Y=b*pitch+y0;
      if(a<0||b<0||a>=cols||b>=rows||seen[idx]||!walk(X,Y)||damagingFireFissure(state,X,Y))continue;
      seen[idx]=1;
      queue.push(idx);
    }
  }
  return false;
};
for (const [x,y] of [[443,225],[436,225]]) {
  const state=newFireAdventure();
  state.tiles=1;
  assert(!canCrossSeam(state), 'the visible seam has no dry shortcut');
  const crossing = findFireTilePlacement(state,x,y,22);
  assert(crossing && placeFireTile(state,crossing));
  assert(canCrossSeam(state), 'one dynamically chosen tile can make a safe crossing');
  assert.equal(state.tiles,0);
}
console.log('Fire Lands: all-platform scan, actual placement near feet, local damage protection, single-claim finite loot, two safe choices across the final seam.');

// Behind the last bridge seam, the new dry stepping stones form a precise
// but usable 7-pixel-wide route. The route reaches the chest and chamber
// action range without requiring a second frost tile.
const clearDisk = (x,y) => {
  for (let dy=-3;dy<=3;dy++) for (let dx=-3;dx<=3;dx++)
    if (dx*dx+dy*dy<=9 && (!walk(x+dx,y+dy)||isFireLavaCrack(x+dx,y+dy))) return false;
  return true;
};
assert(clearDisk(450,252), 'dry starting bank beyond bridge fissure');
const reached = new Set(['450,252']);
const accessible = [[450,252]];
for (const [x,y] of accessible) {
  for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const X=x+dx, Y=y+dy, key=`${X},${Y}`;
    if (X<248||X>465||Y<240||Y>350||reached.has(key)||!clearDisk(X,Y)) continue;
    reached.add(key);
    accessible.push([X,Y]);
  }
}
assert(reached.has('329,304'), 'precision route must reach the pictured part of the plateau');
assert(reached.has('288,334'), 'precision route must reach the new dry chest');
assert(accessible.some(([x,y])=>Math.hypot(x-FIRE_VOLCANO_ENTRY.x,y-FIRE_VOLCANO_ENTRY.y)<=22),
  'precision route must reach chamber action range');
for (const [x,y] of [[443,229],[414,276],[357,285],[368,296]]) {
  assert(damagingFireFissure(newFireAdventure(),x,y), `uncovered visible lava still burns at ${x},${y}`);
}
assert(!walk(389,327), 'stone pads never extend walkable terrain over the cliff');
