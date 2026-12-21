/** World-space layout. The painter and gameplay both consume this authored graph. */
export interface ForestPoint { readonly x:number; readonly y:number }
interface ForestTrailPoint extends ForestPoint { readonly radius:number }
export type ForestGround = 'land'|'swamp'|'stone'|'blocked';
export type DarkForestCave = 'goblin'|'balance'|'melody'|'pairs';

const p=(x:number,y:number):ForestPoint=>({x,y});
const t=(x:number,y:number,radius:number):ForestTrailPoint=>({x,y,radius});
export const DARK_FOREST_WIDTH=4352;
export const DARK_FOREST_HEIGHT=3200;
export const FOREST_BACKGROUND_TILES=[
  {key:'dark-forest-nw',path:'./assets/world/dark-forest/world-nw.webp',x:0,y:0},
  {key:'dark-forest-ne',path:'./assets/world/dark-forest/world-ne.webp',x:2176,y:0},
  {key:'dark-forest-sw',path:'./assets/world/dark-forest/world-sw.webp',x:0,y:1600},
  {key:'dark-forest-se',path:'./assets/world/dark-forest/world-se.webp',x:2176,y:1600},
] as const;

export const FOREST_SPAWN=p(270,2860);
export const FOREST_SAVE_TOTEM=p(2440,1440);
export const FOREST_SAVE_RETURN=p(2490,1470);
export const FOREST_WHIP=p(1240,2310);
export const FOREST_GUARDIAN=p(3440,440);
export const FOREST_FINAL_GATE=p(3630,360);
export const FOREST_EXIT=p(3830,315);
export const FOREST_CAVES=[
  {id:'goblin',x:495,y:2050,approach:p(560,2220),label:'Gruta de las Vasijas',clue:'Frente a la roca hay vasijas rotas.'},
  {id:'balance',x:3810,y:1730,approach:p(3780,1860),label:'Cueva de la Balanza',clue:'Piedras apiladas señalan una grieta.'},
  {id:'melody',x:880,y:1085,approach:p(940,1220),label:'Gruta del Árbol Cantor',clue:'Se oye el mismo canto entre los helechos.'},
  {id:'pairs',x:3700,y:990,approach:p(3590,1000),label:'Cueva de las Huellas',clue:'En la piedra hay dos huellas iguales.'},
] as const satisfies readonly (ForestPoint & {id:DarkForestCave;approach:ForestPoint;label:string;clue:string})[];

export const FOREST_SWAMP_BANKS=[p(1790,2440), p(2610,2200)] as const;
export const FOREST_SWAMP_STONES=[
  {x:1897,y:2418,radius:36,unstable:false},
  {x:2013,y:2380,radius:34,unstable:true},
  {x:2107,y:2271,radius:39,unstable:false},
  {x:2236,y:2260,radius:30,unstable:true},
  {x:2334,y:2339,radius:37,unstable:false},
  {x:2450,y:2303,radius:30,unstable:true},
  {x:2512,y:2213,radius:36,unstable:false},
] as const;
export const FOREST_SWAMP_POND={x:2200,y:2322,rx:416,ry:311} as const;

export const FOREST_QUICKSAND=[
  {id:'practice',x:1450,y:2495,radius:53,tree:p(1552,2470),tutorial:true},
  // Anchor beyond the trap on the path toward the guardian.
  {id:'deep',x:2860,y:870,radius:75,tree:p(2789,783),tutorial:false},
] as const;

export const FOREST_FRUIT=[
  {id:'sand-refuge',x:1630,y:2475},
  {id:'song-branch',x:1210,y:1480},
  {id:'stone-detour',x:3308,y:1985},
] as const;
export const FOREST_TORCHES=[
  {id:'swamp-cairn',x:1736,y:2472},
  {id:'west-crossing',x:2650,y:1560},
  {id:'upper-junction',x:3093,y:1252},
] as const;

export const FOREST_MONKEYS=[
  {id:'monkey-entry',x:1049,y:2496},
  {id:'monkey-willow',x:1580,y:1560},
  {id:'monkey-ledge',x:3260,y:1100},
] as const;
export const FOREST_BOARS=[
  {id:'boar-east',x:3090,y:1896,patrol:[p(3055,1892),p(3150,1900),p(3228,1950),p(3172,1920)]},
  {id:'boar-west',x:1950,y:1458,patrol:[p(1950,1458),p(1870,1420),p(1790,1467),p(1860,1438)]},
] as const;
export const FOREST_BIRDS=[
  {id:'bird-entry',from:p(737,2822),to:p(729,2670)},
  {id:'bird-grove',from:p(1482,1565),to:p(1440,1718)},
  {id:'bird-east',from:p(3508,1980),to:p(3524,2132)},
] as const;

/** Radius is the distance from the track's center to its mossy edge. */
export const FOREST_TRAILS:readonly (readonly ForestTrailPoint[])[]=[
  [t(270,2860,100),t(412,2795,68),t(555,2800,56),t(710,2745,50),t(830,2590,86),t(1050,2520,67),
   t(1220,2440,76),t(1450,2495,46),t(1630,2475,72),t(1790,2440,75)],
  [t(830,2590,86),t(801,2410,49),t(730,2317,53),t(560,2220,58),t(495,2050,83)],
  [t(1220,2440,76),t(1210,2360,53),t(1240,2310,58)],
  [t(2610,2200,95),t(2760,2120,59),t(2822,2000,56),t(2900,1880,81),t(2820,1770,58),t(2750,1680,52),t(2690,1530,94)],
  [t(2900,1880,81),t(3150,1900,66),t(3380,2030,65),t(3580,2050,51),t(3720,1920,51),t(3780,1860,59),t(3810,1730,81)],
  [t(2690,1530,94),t(2580,1475,53),t(2490,1470,55),t(2440,1440,59)],
  [t(2690,1530,94),t(2480,1660,65),t(2240,1620,48),t(2040,1490,52),t(1870,1420,64),t(1640,1550,53),
   t(1440,1640,66),t(1240,1510,57),t(1100,1320,56),t(940,1220,54),t(880,1085,83)],
  [t(2690,1530,94),t(2840,1510,51),t(2970,1480,58),t(3070,1290,86),t(3240,1120,54),t(3460,1120,55),t(3590,1000,54),t(3700,990,78)],
  [t(3070,1290,86),t(3090,1130,51),t(3030,1040,62),t(2931,957,52),t(2860,870,60),t(2720,710,63),t(2860,550,51),
   t(3060,517,56),t(3210,490,80),t(3440,440,133),t(3630,360,108),t(3830,315,81)],
];

export function forestTrailDistance(x:number,y:number):number{
  let nearest=Infinity;
  for(const trail of FOREST_TRAILS)for(let i=1;i<trail.length;i++){
    const a=trail[i-1],b=trail[i],dx=b.x-a.x,dy=b.y-a.y;
    const u=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy)));
    nearest=Math.min(nearest,Math.hypot(x-a.x-u*dx,y-a.y-u*dy)-(a.radius+(b.radius-a.radius)*u));
  }
  return nearest;
}

export function forestGroundAt(x:number,y:number):ForestGround{
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0||x>DARK_FOREST_WIDTH||y>DARK_FOREST_HEIGHT)return 'blocked';
  if(forestTrailDistance(x,y)<=0)return 'land';
  if(FOREST_SWAMP_STONES.some(s=>Math.hypot(x-s.x,y-s.y)<=s.radius))return 'stone';
  const pool=FOREST_SWAMP_POND;
  if(((x-pool.x)/pool.rx)**2+((y-pool.y)/pool.ry)**2<=1)return 'swamp';
  return 'blocked';
}

export function forestWalkable(x:number,y:number):boolean{
  const v=forestGroundAt(x,y);
  return v==='land'||v==='stone';
}
