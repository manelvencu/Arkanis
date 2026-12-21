/** A continuous, 20-screen course; x/y values are unscaled world pixels. */
export interface RiverPoint { readonly x:number; readonly y:number }
export interface RiverOval extends RiverPoint { readonly rx:number; readonly ry:number }
export type RiverGround='water'|'shallow'|'rock'|'bank'|'blocked';
export const RIVER_WIDTH=960;
export const RIVER_TILE_HEIGHT=540;
export const RIVER_VIEWPORT_HEIGHT=RIVER_TILE_HEIGHT;
export const RIVER_SCREENS=20;
export const RIVER_HEIGHT=RIVER_TILE_HEIGHT*RIVER_SCREENS;
export const RIVER_FINISH_Y=10518;
const p=(x:number,y:number):RiverPoint=>({x,y});
export const RIVER_SPAWN=p(490,235);
export const RIVER_WATERFALL=p(520,RIVER_FINISH_Y);
export const RIVER_EXIT=p(520,10632);

export const RIVER_BACKGROUND_TILES=Array.from({length:RIVER_HEIGHT/RIVER_TILE_HEIGHT},(_,i)=>{
  const ordinal=String(i+1).padStart(2,'0');
  return {key:'crocodile-river-'+ordinal,path:'./assets/world/crocodile-river/river-'+ordinal+'.webp',x:0,y:i*RIVER_TILE_HEIGHT};
});

export const RIVER_RAPIDS=[
  {id:'the-throat',from:1270,to:1780},
  {id:'the-gorge',from:4050,to:4520},
  {id:'the-braided-run',from:8110,to:8525},
  {id:'the-forked-run',from:9735,to:10220},
] as const;

export const RIVER_BANKS=[
  {id:'willow',name:'Refugio del Sauce',x:245,y:880,rx:113,ry:148,water:p(370,907),heal:100,challenge:'reeds'},
  {id:'stone',name:'Orilla de los Cantos',x:792,y:2358,rx:110,ry:151,water:p(665,2358),heal:100,challenge:'stones'},
  {id:'gorge-bank',name:'Orilla de la Garganta',x:764,y:4750,rx:108,ry:144,water:p(640,4750),heal:100,challenge:'reeds'},
  {id:'eddy-bank',name:'Remanso de los Remolinos',x:216,y:6800,rx:114,ry:152,water:p(346,6800),heal:100,challenge:'reeds'},
  {id:'timber',name:'Remanso de los Troncos',x:156,y:9050,rx:116,ry:150,water:p(284,9064),heal:100,challenge:'logs'},
] as const;

/** Golden heart is inland, beyond the eddy shore's landing point. */
export const RIVER_LIFE_REWARD={id:'river',bank:'eddy-bank',x:169,y:6850} as const;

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
  {id:'narrows-boulder',x:450,y:3555,rx:54,ry:54},
  {id:'narrows-left',x:363,y:3740,rx:40,ry:61},
  {id:'narrows-right',x:585,y:3866,rx:45,ry:59},
  {id:'gorge-boulder',x:486,y:4170,rx:31,ry:54},
  {id:'gorge-a',x:378,y:4285,rx:43,ry:46},
  {id:'gorge-b',x:370,y:4444,rx:30,ry:55},
  {id:'fallen-ridge',x:594,y:5050,rx:42,ry:58},
  {id:'backchannel',x:480,y:5240,rx:35,ry:42},
  {id:'eddy-right',x:552,y:5620,rx:47,ry:56},
  {id:'eddy-left',x:368,y:5995,rx:30,ry:50},
  {id:'eddy-ledge',x:577,y:6420,rx:33,ry:62},
  {id:'eddy-shelf',x:473,y:7100,rx:29,ry:54},
  {id:'eddy-outflow',x:347,y:7596,rx:40,ry:64},
  {id:'braid-left',x:423,y:8190,rx:32,ry:49},
  {id:'braid-right',x:559,y:8440,rx:38,ry:54},
  {id:'left-ledges',x:530,y:8893,rx:30,ry:37},
  {id:'below-refuge',x:477,y:9335,rx:35,ry:40},
  {id:'fork-a',x:495,y:9814,rx:34,ry:41},
  {id:'fork-b',x:641,y:9930,rx:27,ry:42},
  {id:'fork-c',x:563,y:10080,rx:32,ry:39},
  {id:'pressure-rock',x:485,y:10204,rx:24,ry:36},
] as const;

export const RIVER_LOGS=[
  {id:'log-north',x:453,y:620,rx:50,ry:15},
  {id:'log-throat',x:475,y:1317,rx:46,ry:15},
  {id:'log-quiet',x:394,y:1905,rx:49,ry:15},
  {id:'log-bend',x:592,y:2585,rx:55,ry:16},
  {id:'log-backwater',x:535,y:3107,rx:52,ry:15},
  {id:'log-shoal',x:520,y:3650,rx:58,ry:16,swing:72},
  {id:'log-gorge',x:452,y:3984,rx:55,ry:15,swing:68},
  {id:'log-rockfield',x:350,y:4390,rx:60,ry:15,swing:75},
  {id:'log-willow-neck',x:570,y:4875,rx:53,ry:15,swing:63},
  {id:'log-eddy-a',x:405,y:5540,rx:53,ry:16,swing:47},
  {id:'log-eddy-b',x:510,y:6280,rx:62,ry:15,swing:60},
  {id:'log-outflow',x:478,y:7790,rx:60,ry:19,swing:71},
  {id:'log-before-sprint',x:500,y:8770,rx:52,ry:16,swing:58},
  {id:'log-lower',x:442,y:9232,rx:51,ry:15},
  {id:'log-fork',x:566,y:9790,rx:54,ry:17},
] as const;

export const RIVER_WHIRLPOOLS=[
  {id:'shelf-eddy',x:590,y:5820,radius:103,pull:93,rotation:1},
  {id:'twin-west',x:440,y:6535,radius:104,pull:99,rotation:-1},
  {id:'slow-eddy',x:596,y:7100,radius:110,pull:110,rotation:1},
  {id:'outflow-eddy',x:319,y:7448,radius:102,pull:107,rotation:-1},
] as const;

export const RIVER_SECTIONS=[
  {from:0,name:'Juncales del río'},
  {from:2950,name:'Garganta de los troncos'},
  {from:5320,name:'Cuenca de los remolinos'},
  {from:8020,name:'Rápidos de la catarata'},
] as const;

export const RIVER_CROCODILES=[
  {id:'croc-north',x:456,y:740,patrol:[p(413,717),p(485,728),p(560,780),p(462,813)]},
  {id:'croc-throat',x:462,y:1221,patrol:[p(430,1178),p(491,1226),p(538,1250),p(466,1267)]},
  {id:'croc-pond',x:480,y:2130,patrol:[p(423,2127),p(529,2152),p(541,2240),p(441,2232)]},
  {id:'croc-bend',x:600,y:2740,patrol:[p(556,2705),p(646,2723),p(714,2799),p(582,2810)]},
  {id:'croc-riffle',x:522,y:3358,patrol:[p(455,3312),p(555,3320),p(588,3400),p(480,3430)]},
  {id:'croc-reeds',x:405,y:1005,patrol:[p(369,976),p(444,997),p(449,1053),p(390,1043)]},
  {id:'croc-narrows',x:558,y:3695,patrol:[p(519,3610),p(585,3655),p(586,3775),p(535,3748)]},
  {id:'croc-gorge',x:382,y:4107,patrol:[p(375,4055),p(418,4090),p(436,4160),p(385,4170)]},
  {id:'croc-landing',x:460,y:4710,patrol:[p(414,4684),p(532,4707),p(542,4791),p(442,4775)]},
  {id:'croc-backchannel',x:485,y:5358,patrol:[p(480,5305),p(530,5365),p(500,5440),p(422,5360)]},
  {id:'croc-eddies',x:540,y:6115,patrol:[p(481,6077),p(570,6114),p(581,6206),p(514,6200)]},
  {id:'croc-twin',x:475,y:6772,patrol:[p(411,6706),p(507,6730),p(518,6830),p(430,6810)]},
  {id:'croc-outflow',x:470,y:7732,patrol:[p(439,7680),p(520,7743),p(500,7810),p(420,7790)]},
  {id:'croc-braid',x:357,y:8240,patrol:[p(363,8205),p(387,8240),p(396,8315),p(359,8296)],cross:true},
  {id:'croc-sprint',x:576,y:8580,patrol:[p(589,8521),p(574,8584),p(547,8640),p(560,8598)],cross:true},
  {id:'croc-lower',x:448,y:9470,patrol:[p(404,9450),p(499,9470),p(550,9560),p(463,9580)],cross:true},
  {id:'croc-fork',x:612,y:10103,patrol:[p(611,10047),p(645,10109),p(612,10180),p(588,10140)],cross:true},
] as const;

// [y, center of channel, half-width]. Cubic interpolation keeps banks,
// author positions and current tangents in the same world coordinates.
export const RIVER_KNOTS=[
  [0,489,191],[280,487,200],[545,423,187],[785,464,187],[1060,524,186],
  [1260,502,169],[1430,455,139],[1580,402,125],[1740,434,144],
  [1950,407,195],[2180,479,217],[2360,539,210],[2600,594,190],
  [2780,614,178],[3040,558,159],[3260,500,165],[3480,443,194],
  [3660,492,147],[3820,472,163],[4060,486,140],[4240,431,119],[4420,408,129],
  [4630,467,152],[4750,531,179],[5010,559,165],[5240,480,171],
  [5500,449,197],[5730,492,210],[6050,544,202],[6310,545,195],[6520,523,204],
  [6800,496,183],[7050,502,188],[7320,420,179],[7560,420,191],[7800,460,175],
  [8040,465,155],[8270,458,136],[8500,518,143],[8710,480,171],[8880,443,194],
  [9060,418,190],[9250,408,197],[9450,463,178],[9660,546,177],
  [9850,578,155],[9970,585,134],[10110,561,124],[10230,534,119],
  [10360,521,118],[10518,520,108],[10640,520,154],[10800,520,201],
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
  const fall=clamp((y-(RIVER_FINISH_Y-188))/190,0,1)*90;
  const velocity=(slow+9*Math.sin(y*.011)+145*Math.max(...tides)+fall)*(ground==='shallow'?.62:1);
  const tangent=(riverChannelAt(y+20).center-riverChannelAt(y-20).center)/40;
  const inward=clamp((channel.center-x)/(channel.width/2),-1,1);
  let pullX=0,pullY=0;
  for(const vortex of RIVER_WHIRLPOOLS){
    const dx=vortex.x-x,dy=vortex.y-y,d=Math.hypot(dx,dy);
    if(d>=vortex.radius||d<1)continue;
    const strength=Math.sin(Math.PI*(1-d/vortex.radius)*.5)*vortex.pull;
    const nx=dx/d,ny=dy/d;
    pullX+=(nx+ny*.32*vortex.rotation)*strength;
    pullY+=(ny-nx*.32*vortex.rotation)*strength*.38;
  }
  return p(tangent*velocity*.63+inward*(ground==='shallow'?24:7)+pullX,velocity+pullY);
}
