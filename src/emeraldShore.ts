import { COAST_EDGE } from './emeraldShoreCoast.ts';

export interface ShorePoint { x: number; y: number }
export const EMERALD_WORLD_WIDTH = 5120;
export const EMERALD_WORLD_HEIGHT = 3840;
export const EMERALD_LAND_TOP = 2440;
export const EMERALD_LAND_WIDTH = 1800;
export const EMERALD_WATER_TEXTURE_PATH = './assets/world/emerald-shore/sea.webp';
export const SHORE_START = { x: 350, y: 3540 };
export const HATCHET = { x: 401, y: 3511 };
export const WRECK = { x: 1015, y: 3155 };
export const MAST = { x: 1045, y: 3200 };
export const OAR = { x: 1002, y: 3259 };
export const RAFT_SITE = { x: 1193, y: 3423 };

export const SHORE_PALMS = [
  { x: 316, y: 3280 },
  { x: 642, y: 3095 },
  { x: 540, y: 3511 },
  { x: 909, y: 3541 }
] as const;
export const SHORE_BUSHES = [
  { x: 241, y: 3165 },
  { x: 704, y: 3500 },
  { x: 1105, y: 3660 }
] as const;
export const SHORE_SCENIC_PALMS = [
  { x: 129, y: 2930 }, { x: 231, y: 2995 }, { x: 379, y: 3038 },
  { x: 495, y: 3081 }, { x: 106, y: 3300 },
  { x: 132, y: 3660 }, { x: 279, y: 3745 }, { x: 452, y: 3782 },
  { x: 834, y: 3749 }, { x: 1114, y: 3769 }
] as const;
export const SHORE_SCENIC_BUSHES = [
  { x: 168, y: 3053 }, { x: 425, y: 3160 }, { x: 250, y: 3396 },
  { x: 228, y: 3633 }, { x: 634, y: 3750 }, { x: 935, y: 3783 }
] as const;

export const SHORE_LOG_HALF_W = 43;
export const SHORE_LOG_HALF_H = 16;
export const SHORE_INTERACT_RANGE = 70;
export const SHORE_DOCK_RADIUS = 88;
export const SHORE_RESOURCE_RANGE = 67;

export interface ShorePalmProgress {
  hits: number;
  log: ShorePoint | null;
  delivered: boolean;
  fronds: boolean;
}
export interface EmeraldShoreProgress {
  hatchet: boolean;
  palms: ShorePalmProgress[];
  fibers: boolean[];
  mast: boolean;
  oar: boolean;
  tied: boolean;
  rigged: boolean;
  complete: boolean;
}
export function newEmeraldShore(): EmeraldShoreProgress {
  return {
    hatchet: false,
    palms: SHORE_PALMS.map(() => ({ hits: 0, log: null, delivered: false, fronds: false })),
    fibers: SHORE_BUSHES.map(() => false),
    mast: false, oar: false, tied: false, rigged: false, complete: false
  };
}

export function shoreCoastX(y: number): number {
  const pos = (y - EMERALD_LAND_TOP) / 5;
  if (pos < 0 || pos > COAST_EDGE.length - 1) return 0;
  const i = Math.floor(pos), a = COAST_EDGE[i];
  return a + ((COAST_EDGE[i + 1] ?? a) - a) * (pos - i);
}

export function shoreGround(p: ShorePoint, margin = 12): boolean {
  return p.x >= 40 + margin && p.y >= EMERALD_LAND_TOP + margin
    && p.y <= EMERALD_WORLD_HEIGHT - 32 - margin
    && p.x <= Math.min(shoreCoastX(p.y - margin), shoreCoastX(p.y + margin)) - margin;
}

export const shoreDistance = (a: ShorePoint, b: ShorePoint): number =>
  Math.hypot(a.x - b.x, a.y - b.y);
export const originalLogSpot = (id: number): ShorePoint => ({
  x: SHORE_PALMS[id].x + 101, y: SHORE_PALMS[id].y + 6
});
export const frondSpot = (id: number): ShorePoint => ({
  x: SHORE_PALMS[id].x - 3, y: SHORE_PALMS[id].y + 54
});

type ShoreObstacle = Readonly<ShorePoint> & { rx: number; ry: number };
export function shoreObstacles(run: EmeraldShoreProgress): ShoreObstacle[] {
  return [
    ...SHORE_PALMS.map((p, i) => ({ ...p, rx: run.palms[i].hits >= 3 ? 22 : 19, ry: 13 })),
    ...SHORE_SCENIC_PALMS.map(p => ({ ...p, rx: 17, ry: 13 })),
    ...SHORE_BUSHES.map((p, i) => ({ ...p, rx: run.fibers[i] ? 18 : 25, ry: 15 })),
    ...SHORE_SCENIC_BUSHES.map(p => ({ ...p, rx: 18, ry: 13 })),
    { ...WRECK, rx: 55, ry: 29 }
  ];
}
export function shoreBlocked(p: ShorePoint, obstacles: readonly ShoreObstacle[], pad = 6): boolean {
  return obstacles.some(o => Math.abs(p.x - o.x) < o.rx + pad && Math.abs(p.y - o.y) < o.ry + pad);
}
export function shoreLogHits(p: ShorePoint, q: ShorePoint, pad = 6): boolean {
  return Math.abs(p.x-q.x) < SHORE_LOG_HALF_W + pad && Math.abs(p.y-q.y) < SHORE_LOG_HALF_H + pad;
}
export function canMoveShoreLog(run: EmeraldShoreProgress, id: number, p: ShorePoint, obstacles = shoreObstacles(run)): boolean {
  if (!shoreGround(p, 46)) return false;
  if (!shoreGround({x:p.x + 55,y:p.y - 20}, 30)) return false;
  if (obstacles.some(o =>
    Math.abs(p.x-o.x)<o.rx+SHORE_LOG_HALF_W+8 && Math.abs(p.y-o.y)<o.ry+SHORE_LOG_HALF_H+8
  ))return false;
  return run.palms.every((other,i)=>i===id || !other.log || other.delivered
    || Math.abs(p.x-other.log.x)>=2*SHORE_LOG_HALF_W+8
    || Math.abs(p.y-other.log.y)>=2*SHORE_LOG_HALF_H+8);
}

export function chopShorePalm(run: EmeraldShoreProgress, id:number): 0 | 1 | 2 | 3 {
  const palm=run.palms[id];
  if (!run.hatchet || !palm || palm.hits>=3) return 0;
  palm.hits++;
  if (palm.hits===3) {
    // Drop into a nearby clear area, never on a log that was parked there.
    palm.log = findClearShoreLogSpot(run,id) ?? originalLogSpot(id);
  }
  return palm.hits as 1|2|3;
}

export function findClearShoreLogSpot(run: EmeraldShoreProgress,id:number): ShorePoint | undefined {
  const base=originalLogSpot(id), obstacles=shoreObstacles(run);
  for (const [dx,dy] of [[0,0],[20,45],[20,-45],[-35,65],[-35,-65],[-190,0],[80,55],[-155,70]]) {
    const point={x:base.x+dx,y:base.y+dy};
    if (canMoveShoreLog(run,id,point,obstacles) && shoreDistance(point,RAFT_SITE)>SHORE_DOCK_RADIUS+24) return point;
  }
}

export function deliverShoreLog(run: EmeraldShoreProgress,id:number): boolean {
  const palm=run.palms[id];
  if (!palm || palm.delivered || !palm.log || shoreDistance(palm.log,RAFT_SITE)>SHORE_DOCK_RADIUS) return false;
  palm.delivered = true;
  palm.log = null;
  return true;
}

export function collectShoreSupply(run:EmeraldShoreProgress,kind:'hatchet'|'mast'|'oar'|'fronds'|'fiber',id=0): boolean {
  if (kind==='hatchet'||kind==='mast'||kind==='oar') {
    if(run[kind])return false;
    run[kind]=true;
    return true;
  }
  if(kind==='fiber') {
    if(run.fibers[id]!==false)return false;
    run.fibers[id]=true;
    return true;
  }
  const palm=run.palms[id];
  if(!palm || palm.hits<3 || palm.fronds) return false;
  palm.fronds=true;
  return true;
}

export const shoreLogsDelivered=(run:EmeraldShoreProgress):number=>run.palms.filter(p=>p.delivered).length;
export const shoreFronds=(run:EmeraldShoreProgress):number=>run.palms.filter(p=>p.fronds).length;
export const shoreFibers=(run:EmeraldShoreProgress):number=>run.fibers.filter(Boolean).length;
export const shoreRaftPhase=(run:EmeraldShoreProgress):number=>
  run.complete?6:run.rigged?5:run.tied?4:Math.min(3,shoreLogsDelivered(run));

export type ShoreBuildStep = 'tie'|'rig'|'sail';
export function nextShoreBuildStep(run:EmeraldShoreProgress): ShoreBuildStep | undefined {
  if(run.complete || shoreLogsDelivered(run)!==4)return;
  if(!run.tied) return shoreFibers(run)===3?'tie':undefined;
  if(!run.rigged) return run.mast&&run.oar?'rig':undefined;
  return shoreFronds(run)===4?'sail':undefined;
}
export function buildShoreRaft(run: EmeraldShoreProgress): ShoreBuildStep | undefined {
  const step = nextShoreBuildStep(run);
  if(step==='tie')run.tied=true;
  if(step==='rig')run.rigged=true;
  if(step==='sail')run.complete=true;
  return step;
}
