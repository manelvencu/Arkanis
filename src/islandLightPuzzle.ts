/** Discrete ray optics for the Temple of Light, with no Phaser dependency.
 * Facing 0=/, 1=\\, 2=edge-on (the ray passes straight through). */
export type MirrorFacing = 0 | 1 | 2;
export type LightCell = Readonly<{ col: number; row: number }>;
export const LIGHT_COLS = 8;
export const LIGHT_ROWS = 6;
export const SUN_SOURCE: LightCell = {col: 0, row: 3};
export const SUN_ALTAR: LightCell = {col: 7, row: 2};
export const SUN_PRISM: LightCell = {col: 5, row: 4};
export const LIGHT_MIRRORS: readonly LightCell[] = [
  {col:1,row:3}, {col:1,row:1}, {col:3,row:1}, {col:5,row:1},
  {col:6,row:2}, {col:3,row:4}, {col:3,row:5}, {col:6,row:5}, {col:6,row:4}
];
export const LIGHT_SEALS: readonly LightCell[] = [{col:6,row:3},{col:7,row:4}];
export const LIGHT_STONES: readonly LightCell[] = [
  {col:6,row:1},{col:3,row:3},{col:4,row:0},{col:5,row:0},{col:7,row:3}
];
export const LIGHT_INITIAL: readonly MirrorFacing[] = [1,2,1,0,1,2,2,1,2];
// Coordinates alone define optics; the solution is never used by the game.
const directions = [[1,0],[0,1],[-1,0],[0,-1]] as const;
const slash = [3,2,1,0] as const;
const backslash = [1,0,3,2] as const;
const equal = (a: LightCell,b:LightCell) => a.col===b.col && a.row===b.row;

export interface LightTrace {
  points: LightCell[];
  branches: LightCell[][];
  seals: boolean[];
  status: 'lost'|'stone'|'loop'|'unlit'|'solved';
}

export function rotateLightMirror(facings: MirrorFacing[], index: number, reverse=false): boolean {
  if (!Number.isInteger(index) || index<0 || index>=LIGHT_MIRRORS.length || facings.length!==LIGHT_MIRRORS.length ||
      ![0,1,2].includes(facings[index])) return false;
  facings[index]=((facings[index]+(reverse?2:1))%3) as MirrorFacing;
  return true;
}

export function traceTempleLight(facings: readonly MirrorFacing[]): LightTrace {
  type Direction = 0|1|2|3;
  const branches: LightCell[][] = [];
  const seals = LIGHT_SEALS.map(()=>false);
  let altar = false;
  let split = false;
  const walk = (origin: LightCell, start: Direction, branch=-1): LightTrace['status'] => {
    let cell = origin, dir = start;
    const points: LightCell[] = [cell];
    const seen = new Set<number>();
    branches.push(points);
    while (true) {
      const [dx,dy]=directions[dir];
      cell={col:cell.col+dx,row:cell.row+dy};
      if(cell.col<0 || cell.col>=LIGHT_COLS || cell.row<0 || cell.row>=LIGHT_ROWS) return 'lost';
      points.push(cell);
      const signature=((cell.row*LIGHT_COLS+cell.col)*4)+dir;
      if(seen.has(signature))return 'loop';
      seen.add(signature);
      if(equal(cell,SUN_SOURCE)||LIGHT_STONES.some(p=>equal(p,cell)))return 'stone';
      if(equal(cell,SUN_PRISM)){
        // The prism accepts sunlight from its north face. Each exit retains
        // its color even when both branches hit the same mirror.
        if(split||dir!==1)return 'stone';
        split=true;
        walk(cell,0,0);
        walk(cell,2,1);
        return 'unlit';
      }
      const seal=LIGHT_SEALS.findIndex(p=>equal(p,cell));
      if(seal===branch&&seal!==-1)seals[seal]=true;
      if(equal(cell,SUN_ALTAR)){altar ||= branch===0;return 'unlit';}
      const i=LIGHT_MIRRORS.findIndex(p=>equal(p,cell));
      if(i===-1)continue;
      if(facings[i]===0)dir=slash[dir];
      else if(facings[i]===1)dir=backslash[dir];
    }
  };
  const status=walk(SUN_SOURCE,0);
  return {points:branches.flat(),branches,seals,status: altar&&split&&seals.every(Boolean)?'solved':status};
}

/** Navigate between mirrors spatially rather than requiring exact grid neighbours. */
export function moveLightSelection(index:number, dx:number,dy:number): number {
  const from=LIGHT_MIRRORS[index];
  if(!from||Math.abs(dx)+Math.abs(dy)!==1)return index;
  let target=index, best=Infinity;
  for(let i=0;i<LIGHT_MIRRORS.length;i++){
    const p=LIGHT_MIRRORS[i], x=p.col-from.col,y=p.row-from.row;
    const forwards=x*dx+y*dy, across=Math.abs(x*dy-y*dx);
    if(forwards<=0)continue;
    const score=forwards+across*2.2;
    if(score<best){ best=score;target=i; }
  }
  return target;
}
