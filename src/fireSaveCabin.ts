/** Door and safe restart exit in the 1400 × 1050 Fire Lands art coordinates. */
export const FIRE_SAVE_CABIN_DOOR = { x: 535, y: 644, reach: 10 } as const;
export const FIRE_SAVE_CABIN_EXIT = { x: 535, y: 651 } as const;

export function isFireSaveCabinDoorApproach(x: number, y: number): boolean {
  const door = FIRE_SAVE_CABIN_DOOR;
  return Math.hypot(x - door.x, y - door.y) <= door.reach;
}
