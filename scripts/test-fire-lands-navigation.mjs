import { isFireLandsWalkable as walk, FIRE_LANDS_HOUSES } from '../src/fireLandsNavigation.ts';
import assert from 'node:assert/strict';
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

// NPC route graph: each segment must stay on the walkable surface and avoid
// the authored damage cells, with every node connected to the initial village.
const {FIRE_VILLAGER_NODES: nodes,FIRE_VILLAGER_EDGES: edges}=await import('../src/fireLandsNavigation.ts');
const danger=new Set(['21:84','36:66','53:66','36:65','36:64','37:64']);
for(let r=58;r<=59;r++)for(let c=26;c<=29;c++)danger.add(c+':'+r);
const connected=new Set(['a']);
for(let i=0;i<edges.length;i++)for(const [a,b] of edges){if(connected.has(a))connected.add(b);if(connected.has(b))connected.add(a);}
assert.equal(connected.size,Object.keys(nodes).length,'NPC network disconnected');
for(const [a,b] of edges){
  const [x,y]=nodes[a],[xx,yy]=nodes[b],n=Math.ceil(Math.hypot(xx-x,yy-y)*2);
  for(let i=0;i<=n;i++){
    const X=x+(xx-x)*i/n,Y=y+(yy-y)*i/n;
    assert(w(X,Y),a+' -> '+b+' crosses an obstacle at '+X+','+Y);
    const cell=(Math.floor(X*128/1400)+1)+':'+(Math.floor(Y*96/1050)+1);
    assert(!danger.has(cell),a+' -> '+b+' crosses dangerous cell '+cell);
  }
}
console.log('Villager patrol paths:',edges.length,'all connected and safe');
