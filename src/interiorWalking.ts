import type * as Phaser from 'phaser';

/** All ordinary 960×540 interiors share a world-space walking pace. */
export const INTERIOR_WALK_SPEED = 135;

/**
 * The collision grid, not Arcade velocity, owns the player's position.
 * Arcade preUpdate records the starting position. If moves is true and the
 * scene updates the body from the moved sprite, Arcade postUpdate adds that
 * delta to the sprite a second time (and can skip a blocked grid cell).
 * Keep the body usable for queries while disabling automatic displacement.
 */
export function useGridControlledBody(body: Pick<Phaser.Physics.Arcade.Body,'moves'|'setVelocity'|'setAllowGravity'>): void {
  body.setVelocity(0);
  body.setAllowGravity(false);
  body.moves = false;
}

export const WORKSHOP_WALK_SPEED = 150;
export const WORKSHOP_PUSH_SPEED = 110;
/** The workshop moves one cell at a time; pace is independent of its cell size. */
export function workshopStepDuration(dx: number, dy: number, pushing: boolean): number {
  return Math.round(1000 * Math.hypot(dx, dy) / (pushing ? WORKSHOP_PUSH_SPEED : WORKSHOP_WALK_SPEED));
}
