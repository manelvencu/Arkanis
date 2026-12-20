/** Visual-only door thresholds. Positions use room pixels and the walking footprint. */
export const TRAINING_CABIN_DOOR = {
  x: 480,
  thresholdY: 462,
  feetOffset: 25,
  openHalfWidth: 86,
  openDistance: 86,
  closeHalfWidth: 104,
  closeDistance: 108
} as const;

export function shouldOpenTrainingCabinDoor(x: number, y: number, alreadyOpen: boolean): boolean {
  const door = TRAINING_CABIN_DOOR;
  const dx = Math.abs(x - door.x);
  const dy = Math.abs(y + door.feetOffset - door.thresholdY);
  return dx <= (alreadyOpen ? door.closeHalfWidth : door.openHalfWidth)
    && dy <= (alreadyOpen ? door.closeDistance : door.openDistance);
}
