/** Fifteen-puzzle rules for the Temple of Tides. No Phaser dependency. */
export const MOSAIC_SIDE = 4;
export const MOSAIC_SIZE = MOSAIC_SIDE ** 2;
export const MOSAIC_BLANK = -1;
export const MOSAIC_GOAL = Array.from({ length:MOSAIC_SIZE },(_,i)=>i===MOSAIC_SIZE-1 ? MOSAIC_BLANK : i);
export type MosaicDirection = 'left' | 'right' | 'up' | 'down';
export type MosaicState = { slots: number[]; moves: number };
export type MosaicMove = { tile: number; from: number; to: number };

export function mosaicNeighbors(slot: number): number[] {
  if (!Number.isInteger(slot) || slot < 0 || slot >= MOSAIC_SIZE) return [];
  const x = slot % MOSAIC_SIDE, y = Math.floor(slot / MOSAIC_SIDE);
  return [
    x > 0 ? slot-1 : -1,
    x < MOSAIC_SIDE-1 ? slot+1 : -1,
    y > 0 ? slot-MOSAIC_SIDE : -1,
    y < MOSAIC_SIDE-1 ? slot+MOSAIC_SIDE : -1
  ].filter(index=>index>=0);
}

export function mosaicSolved(state: MosaicState): boolean {
  return state.slots.length===MOSAIC_SIZE && state.slots.every((piece, index)=>piece===MOSAIC_GOAL[index]);
}

export function mosaicSlide(state: MosaicState, slot: number): MosaicMove | undefined {
  const blank = state.slots.indexOf(MOSAIC_BLANK);
  if (!mosaicNeighbors(blank).includes(slot) || mosaicSolved(state)) return undefined;
  const tile = state.slots[slot];
  state.slots[slot] = MOSAIC_BLANK;
  state.slots[blank] = tile;
  state.moves++;
  return {tile,from:slot,to:blank};
}

/** Horizontal or vertical arrows move the blank, never wrap a row. */
export function mosaicSlotAtDirection(state: MosaicState, direction: MosaicDirection): number | undefined {
  const blank=state.slots.indexOf(MOSAIC_BLANK);
  const target=blank+({left:-1,right:1,up:-MOSAIC_SIDE,down:MOSAIC_SIDE}[direction]);
  return mosaicNeighbors(blank).includes(target) ? target : undefined;
}

/** Start from the solved board and walk it with legal, non-backtracking moves.
 * Never shuffle by permutation: that would silently generate unreachable states.
 */
export function emeraldMosaicScramble(): { state: MosaicState; undo: readonly number[] } {
  const slots=[...MOSAIC_GOAL];
  const undo:number[]=[];
  let blank=MOSAIC_SIZE-1, previous=-1, seed=73529;
  for(let i=0;i<26;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const legal=mosaicNeighbors(blank).filter(x=>x!==previous);
    const next=legal[Math.floor((seed/0x100000000)*legal.length)];
    slots[blank]=slots[next];
    slots[next]=MOSAIC_BLANK;
    undo.push(blank);
    previous=blank;
    blank=next;
  }
  return {state:{slots,moves:0},undo:undo.reverse()};
}
