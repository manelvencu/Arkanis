/** Dry ground traced from the snowy landfall painting, excluding the sea and raft. */
export const FROZEN_LANDFALL_WIDTH = 2304;
export const FROZEN_LANDFALL_HEIGHT = 1536;
export const FROZEN_LANDFALL_START = { x: 1130, y: 920 } as const;
const OUTLINE = [[138,613],[209,504],[330,435],[452,404],[540,379],[623,334],[706,293],
  [761,250],[821,240],[872,256],[858,301],[922,341],[1003,370],[1177,412],
  [1269,483],[1380,556],[1430,619],[1300,652],[1164,671],[940,685],[845,672],
  [825,645],[723,632],[659,658],[520,673],[410,657],[274,637]] as const;
export function isFrozenLandfallWalkable(x: number,y: number): boolean {
  if (!Number.isFinite(x)||!Number.isFinite(y)) return false;
  x/=1.5;y/=1.5;
  let inside=false;
  for(let i=0,j=OUTLINE.length-1;i<OUTLINE.length;j=i++) {
    const [xi,yi]=OUTLINE[i], [xj,yj]=OUTLINE[j];
    if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;
  }
  return inside;
}
