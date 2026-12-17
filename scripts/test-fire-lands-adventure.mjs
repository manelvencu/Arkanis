import assert from 'node:assert/strict';
import {
  FIRE_CACHES, FIRE_FISSURES, FIRE_VOLCANO_ENTRY, FIRE_VOLCANO_RETURN, FIRE_ONWARD_PORTAL,
  newFireAdventure, collectFireCache, sealFireFissure, damagingFireFissure, canEnterFireVolcano
} from '../src/fireLandsAdventure.ts';
import { isFireLandsWalkable, FIRE_LANDS_ART_SCALE as scale } from '../src/fireLandsNavigation.ts';

const totals = FIRE_CACHES.reduce((sum,c) => sum + c.units, 0);
const required = FIRE_CACHES.filter(c => c.rest);
assert.equal(totals, 8);
assert.equal(required.reduce((sum,c) => sum + c.units, 0), FIRE_FISSURES.length);
assert.equal(FIRE_FISSURES.length, 7);
const run = newFireAdventure();
assert.equal(canEnterFireVolcano(run), false);
assert.equal(sealFireFissure(run, FIRE_FISSURES[0]), false);
for (const cache of required) {
  assert(collectFireCache(run, cache));
  assert.equal(collectFireCache(run, cache), false);
}
for (const fissure of FIRE_FISSURES) {
  assert.equal(damagingFireFissure(run, fissure.x, fissure.y)?.id, fissure.id);
  assert(sealFireFissure(run, fissure));
  assert.equal(sealFireFissure(run, fissure), false);
  assert.equal(damagingFireFissure(run, fissure.x, fissure.y), undefined);
}
assert.equal(run.tiles, 0);
assert(canEnterFireVolcano(run));
assert(collectFireCache(run, FIRE_CACHES.at(-1)));
assert.equal(run.tiles, 1);
assert.equal(run.checkpoint, 'vigia');

const cold = newFireAdventure();
const walk = (x,y) => isFireLandsWalkable(x*scale,y*scale);
const pitch=2, cols=700, rows=525;
const seen = new Uint8Array(cols*rows);
const start=369*cols+8, q=[start];
seen[start]=1;
for(let i=0;i<q.length;i++){
  const p=q[i],x=p%cols,y=Math.floor(p/cols);
  for(const [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
    const idx=b*cols+a,X=a*pitch,Y=b*pitch;
    if(a<0||b<0||a>=cols||b>=rows||seen[idx]||!walk(X,Y)||damagingFireFissure(cold,X,Y))continue;
    seen[idx]=1;
    q.push(idx);
  }
}
function canReachAction(point,maxDistance) {
  for(let x=Math.ceil((point.x-maxDistance)/pitch);x<=(point.x+maxDistance)/pitch;x++){
    for(let y=Math.ceil((point.y-maxDistance)/pitch);y<=(point.y+maxDistance)/pitch;y++){
      if(Math.hypot(x*pitch-point.x,y*pitch-point.y)<=maxDistance && seen[y*cols+x]) return true;
    }
  }
  return false;
}
for(const f of FIRE_FISSURES){
  assert(walk(f.x,f.y),f.id+' must be on the existing walkable surface');
  for(const [dx,dy] of [[-f.halfWidth,0],[f.halfWidth,0],[0,-f.halfHeight],[0,f.halfHeight]]) {
    assert(walk(f.x+dx,f.y+dy),f.id+' tile footprint crosses a blocked geometry');
  }
  assert(canReachAction(f,20),f.id+' must have a safe action approach');
}
for(const c of FIRE_CACHES){
  assert(walk(c.x,c.y),c.id+' must be on the existing walkable surface');
  assert(canReachAction(c,17),c.id+' needs safe access even before sealing fissures');
  assert(!damagingFireFissure(cold,c.x,c.y),c.id+' cannot be a dangerous checkpoint');
}
for(const point of [FIRE_VOLCANO_ENTRY,FIRE_VOLCANO_RETURN,FIRE_ONWARD_PORTAL]){
  assert(walk(point.x,point.y), 'transition point must be on walkable ground');
  assert(canReachAction(point,20), 'transition point needs safe access');
}
console.log('Fire Lands: seven valid seals, eight finite tiles, safe access to all objectives, recovery and no tile softlock.');
