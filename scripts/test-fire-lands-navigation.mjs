import { isFireLandsWalkable as walk, FIRE_LANDS_HOUSES, fireNorthwestBridgeHorizontalStep } from '../src/fireLandsNavigation.ts';
import assert from 'node:assert/strict';
import { damagingFireFissure, newFireAdventure } from '../src/fireLandsAdventure.ts';
const w=(x,y)=>walk(x*4096/1400,y*3072/1050);
const points = [[16.4,738.3,'spawn'],[280,746,'bridge 1'],[460,650,'southwest'],[720,713,'bridge 2'],[1000,790,'southeast'],[1047,585,'bridge 3'],[1180,510,'east'],[900,399,'bridge 4'],[725,345,'center'],[540,254,'bridge 5'],[288,305,'volcano'],[975,263,'bridge 6'],[1220,205,'portal']];
for(const [x,y,name] of points) assert(w(x,y),name+' not traversable');
for(const [x,y,name] of [[350,390,'cliff'],[675,770,'lava'],[500,828,'cliff'],[540,350,'lava'],[1238,250,'rock'],[850,702,'rock'],[1089,453,'volcano'],[100,100,'island'],[-1,500,'bounds']]) assert(!w(x,y),name+' not blocked');
for(const house of FIRE_LANDS_HOUSES){
  assert(!w(house.x, house.y-house.footprintDepth/2), house.id+' footprint must block movement');
  assert(w(house.x, house.y+5), house.id+' doorway approach must be walkable');
  points.push([house.x,house.y+5,house.id+' doorway']);
}
const W=1400,H=1050, step=2, cols=W/step,rows=H/step;
let visited=new Uint8Array(cols*rows);let queue=[Math.floor(738/step)*cols+Math.floor(16/step)]; visited[queue[0]]=1;
for(let i=0;i<queue.length;i++){let p=queue[i];let x=p%cols,y=Math.floor(p/cols);for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){if(nx<0||ny<0||nx>=cols||ny>=rows)continue;let idx=ny*cols+nx;if(!visited[idx]&&w(nx*step,ny*step)){visited[idx]=1;queue.push(idx)}}}
for(const [x,y,name] of points)assert(visited[Math.floor(y/step)*cols+Math.floor(x/step)]||visited[Math.round(y/step)*cols+Math.round(x/step)],name+' unreachable');
let disconnected=0;for(let y=0;y<rows;y++){for(let x=0;x<cols;x++){if(w(x*step,y*step)&&!visited[y*cols+x])disconnected++}}
console.log('Reachable samples:',queue.length,'disconnected samples:',disconnected);
assert(disconnected<10);

// Northwest bridge: cross both ways using one horizontal arrow, never over
// the foreground supports or lava, as in the real movement loop.
const scale = 4096 / 1400;
for(const [startX,startY,direction] of [[603,279,-1],[482,231,1]]) {
  let x=startX*scale, y=startY*scale;
  for(let n=0;n<150;n++){
    const step = fireNorthwestBridgeHorizontalStep(x,y,direction*3);
    if(!step)break;
    ({x,y}=step);
    assert(walk(x,y),'deck steering must not walk across solid stone or lava');
  }
  assert(direction<0 ? x/scale<480 : x/scale>605,'one horizontal arrow crosses the whole deck');
}
for(const [x,y] of [[470,239],[474,245],[595,282]]) {
  assert(!w(x,y),'foreground pillars cannot be stepped on');
  assert.equal(fireNorthwestBridgeHorizontalStep(x*scale,y*scale,3),undefined);
}

// NPC route graph: each segment must stay on the walkable surface and avoid
// the authored damage cells, with every node connected to the initial village.
const {FIRE_VILLAGER_NODES: nodes,FIRE_VILLAGER_EDGES: edges}=await import('../src/fireLandsNavigation.ts');
const coldWorld = newFireAdventure();
const connected=new Set(['a']);
for(let i=0;i<edges.length;i++)for(const [a,b] of edges){if(connected.has(a))connected.add(b);if(connected.has(b))connected.add(a);}
assert.equal(connected.size,Object.keys(nodes).length,'NPC network disconnected');
for(const [a,b] of edges){
  const [x,y]=nodes[a],[xx,yy]=nodes[b],n=Math.ceil(Math.hypot(xx-x,yy-y)*2);
  for(let i=0;i<=n;i++){
    const X=x+(xx-x)*i/n,Y=y+(yy-y)*i/n;
    assert(w(X,Y),a+' -> '+b+' crosses an obstacle at '+X+','+Y);
    assert(!damagingFireFissure(coldWorld, X, Y),a+' -> '+b+' crosses an active fissure');
  }
}
console.log('Villager patrol paths:',edges.length,'all connected and safe');
