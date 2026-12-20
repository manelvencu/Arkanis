/** A continuous, 10-screen course; x/y values are unscaled world pixels. */
export interface RiverPoint { readonly x:number; readonly y:number }
export interface RiverOval extends RiverPoint { readonly rx:number; readonly ry:number }
export type RiverGround='water'|'shallow'|'rock'|'bank'|'blocked';
export const RIVER_WIDTH=960;
export const RIVER_TILE_HEIGHT=540;
export const RIVER_VIEWPORT_HEIGHT=RIVER_TILE_HEIGHT;
export const RIVER_HEIGHT=5400;
export const RIVER_FINISH_Y=5118;
const p=(x:number,y:number):RiverPoint=>({x,y});
export const RIVER_SPAWN=p(490,235);
export const RIVER_WATERFALL=p(520,RIVER_FINISH_Y);
export const RIVER_EXIT=p(520,5232);

export const RIVER_BACKGROUND_TILES=Array.from({length:RIVER_HEIGHT/RIVER_TILE_HEIGHT},(_,i)=>{
  const ordinal=String(i+1).padStart(2,'0');
  return {key:'crocodile-river-'+ordinal,path:'./assets/world/crocodile-river/river-'+ordinal+'.webp',x:0,y:i*RIVER_TILE_HEIGHT};
});

export const RIVER_RAPIDS=[
  {id:'the-throat',from:1270,to:1780},
  {id:'the-forked-run',from:4335,to:4820},
] as const;

export const RIVER_BANKS=[
  {id:'willow',name:'Refugio del Sauce',x:245,y:880,rx:113,ry:148,water:p(370,907),heal:100,challenge:'reeds'},
  {id:'stone',name:'Orilla de los Cantos',x:792,y:2358,rx:110,ry:151,water:p(665,2358),heal:100,challenge:'stones'},
  {id:'timber',name:'Remanso de los Troncos',x:156,y:3650,rx:116,ry:150,water:p(284,3664),heal:100,challenge:'logs'},
] as const;

/** The map and the movement model share the same closed ellipses. */
export const RIVER_ROCKS=[
  {id:'north-bank-rock',x:553,y:551,rx:23,ry:33},
  {id:'shelf-marker',x:399,y:1111,rx:28,ry:46},
  {id:'throat-a',x:545,y:1394,rx:26,ry:39},
  {id:'throat-b',x:359,y:1543,rx:31,ry:42},
  {id:'throat-c',x:470,y:1657,rx:26,ry:38},
  {id:'quiet-pool',x:364,y:2052,rx:31,ry:39},
  {id:'bend-a',x:521,y:2611,rx:32,ry:42},
  {id:'bend-b',x:676,y:2875,rx:29,ry:43},
  {id:'dark-riffle',x:468,y:3190,rx:30,ry:42},
  {id:'left-ledges',x:530,y:3493,rx:30,ry:37},
  {id:'below-refuge',x:477,y:3935,rx:35,ry:40},
  {id:'fork-a',x:495,y:4414,rx:34,ry:41},
  {id:'fork-b',x:641,y:4530,rx:27,ry:42},
  {id:'fork-c',x:563,y:4680,rx:32,ry:39},
  {id:'pressure-rock',x:485,y:4804,rx:24,ry:36},
] as const;

export const RIVER_LOGS=[
  {id:'log-north',x:453,y:620,rx:50,ry:15},
  {id:'log-throat',x:475,y:1317,rx:46,ry:15},
  {id:'log-quiet',x:394,y:1905,rx:49,ry:15},
  {id:'log-bend',x:592,y:2585,rx:55,ry:16},
  {id:'log-backwater',x:535,y:3107,rx:52,ry:15},
  {id:'log-lower',x:442,y:3832,rx:51,ry:15},
  {id:'log-fork',x:566,y:4390,rx:54,ry:17},
] as const;

export const RIVER_CROCODILES=[
  {id:'croc-north',x:456,y:740,patrol:[p(413,717),p(485,728),p(560,780),p(462,813)]},
  {id:'croc-throat',x:462,y:1221,patrol:[p(430,1178),p(491,1226),p(538,1250),p(466,1267)]},
  {id:'croc-pond',x:480,y:2130,patrol:[p(423,2127),p(529,2152),p(541,2240),p(441,2232)]},
  {id:'croc-bend',x:600,y:2740,patrol:[p(556,2705),p(646,2723),p(714,2799),p(582,2810)]},
  {id:'croc-riffle',x:522,y:3358,patrol:[p(455,3312),p(555,3320),p(588,3400),p(480,3430)]},
  {id:'croc-lower',x:448,y:4070,patrol:[p(404,4050),p(499,4070),p(550,4160),p(463,4180)]},
  {id:'croc-fork',x:612,y:4703,patrol:[p(611,4647),p(645,4709),p(612,4780),p(588,4740)]},
] as const;

// [y, center of channel, half-width]. Cubic interpolation keeps banks,
// author positions and current tangents in the same world coordinates.
export const RIVER_KNOTS=[
  [0,489,191],[280,487,200],[545,423,187],[785,464,187],[1060,524,186],
  [1260,502,169],[1430,455,139],[1580,402,125],[1740,434,144],
  [1950,407,195],[2180,479,217],[2360,539,210],[2600,594,190],
  [2780,614,178],[3040,558,159],[3260,500,165],[3480,443,194],
  [3660,418,190],[3850,408,197],[4050,463,178],[4260,546,177],
  [4450,578,155],[4570,585,134],[4710,561,124],[4830,534,119],
  [4960,521,118],[5118,520,108],[5240,520,154],[5400,520,201],
] as const;

const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(v,b));
function interval(y:number):number{
  let a=0,b=RIVER_KNOTS.length-2;
  while(a<b){
    const c=(a+b+1)>>1;
    if(RIVER_KNOTS[c][0]<=y)a=c;else b=c-1;
  }
  return a;
}
function sample(i:number,y:number,axis:1|2):number{
  const a=RIVER_KNOTS[i],b=RIVER_KNOTS[i+1];
  const prev=RIVER_KNOTS[Math.max(0,i-1)],next=RIVER_KNOTS[Math.min(RIVER_KNOTS.length-1,i+2)];
  const len=b[0]-a[0],u=clamp((y-a[0])/len,0,1),u2=u*u,u3=u*u*u;
  const s0=(b[axis]-prev[axis])/(b[0]-prev[0])*len;
  const s1=(next[axis]-a[axis])/(next[0]-a[0])*len;
  return (2*u3-3*u2+1)*a[axis]+(u3-2*u2+u)*s0+(-2*u3+3*u2)*b[axis]+(u3-u2)*s1;
}
export function riverChannelAt(y:number){
  const n=interval(y),center=sample(n,y,1),half=sample(n,y,2);
  return {left:center-half,right:center+half,center,width:half*2};
}
function ovalContains(x:number,y:number,o:RiverOval){
  return ((x-o.x)/o.rx)**2+((y-o.y)/o.ry)**2<=1;
}
export function riverGroundAt(x:number,y:number):RiverGround{
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>RIVER_WIDTH||y<0||y>RIVER_HEIGHT)return 'blocked';
  if(RIVER_BANKS.some(b=>ovalContains(x,y,b)))return 'bank';
  const channel=riverChannelAt(y);
  if(x<channel.left||x>channel.right)return 'blocked';
  if(RIVER_ROCKS.some(r=>ovalContains(x,y,r)))return 'rock';
  return Math.min(x-channel.left,channel.right-x)<42?'shallow':'water';
}
export function riverCurrentAt(x:number,y:number):RiverPoint{
  const ground=riverGroundAt(x,y);
  if(ground==='bank'||ground==='blocked'||ground==='rock')return p(0,0);
  const channel=riverChannelAt(y);
  const tides=RIVER_RAPIDS.map(r=>{
    const f=clamp((y-r.from)/(r.to-r.from),0,1);
    return Math.sin(Math.PI*f)**.57;
  });
  const slow=y<420?25:38;
  const fall=clamp((y-4930)/190,0,1)*90;
  const velocity=(slow+9*Math.sin(y*.011)+145*Math.max(...tides)+fall)*(ground==='shallow'?.62:1);
  const tangent=(riverChannelAt(y+20).center-riverChannelAt(y-20).center)/40;
  const inward=clamp((channel.center-x)/(channel.width/2),-1,1);
  return p(tangent*velocity*.63+inward*(ground==='shallow'?24:7),velocity);
}
