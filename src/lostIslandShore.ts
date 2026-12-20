/** The quiet landfall, in coordinates of the painted shore. */
export const LOST_ISLAND_WIDTH = 2304;
export const LOST_ISLAND_HEIGHT = 1536;
export const LOST_ISLAND_LANDING = { x: 1190, y: 930 } as const;
/** The save stone is tucked under the eastern treeline, away from the main trail. */
export const ISLAND_SAVE_TOTEM = { x: 1780, y: 725 } as const;
export const ISLAND_SAVE_RESTART = { x: 1762, y: 764 } as const;
export const ISLAND_SAVE_REACH = 68;
export const isIslandSaveTotemFootprint = (x:number,y:number):boolean =>
  Math.hypot((x-ISLAND_SAVE_TOTEM.x)/22,(y-ISLAND_SAVE_TOTEM.y)/12)<1;

type Point = readonly [number, number];
const ART_SCALE = LOST_ISLAND_WIDTH / 1536;
// Traced on the 1536×1024 painting. The pocket at the south edge
// wraps around the stranded raft; the forest arch stops at its foliage.
const DRY_SHORE: readonly Point[] = [
  [218,590], [243,529], [239,465], [302,418], [472,421], [612,413],
  [663,378], [722,352], [770,315], [787,284], [850,288], [903,308],
  [905,340], [874,363], [934,381], [1067,417], [1148,411], [1231,480],
  [1239,521], [1216,560], [1274,583], [1282,628], [1183,669], [1082,703],
  [935,704], [835,707], [770,642], [718,636], [672,664], [629,700],
  [496,691], [400,677], [291,674], [214,645]
];

function contains(x: number, y: number, outline: readonly Point[]): boolean {
  let inside = false;
  for (let i=0, j=outline.length-1;i<outline.length;j=i++) {
    const [xi,yi] = outline[i], [xj,yj] = outline[j];
    if ((yi>y)!==(yj>y) && x < (xj-xi)*(y-yi)/(yj-yi)+xi) inside=!inside;
  }
  return inside;
}

/** Passability uses the point between the character's feet. */
export function isLostIslandShore(x: number, y: number): boolean {
  return Number.isFinite(x) && Number.isFinite(y) && contains(x/ART_SCALE,y/ART_SCALE,DRY_SHORE);
}
