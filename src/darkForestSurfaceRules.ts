/** Shared plain maths for the player's forest controls (no Phaser dependency). */
export type ForestPosition = { x: number; y: number };
export const FOREST_TORCH_DURATION_MS = 20_000;
export const FOREST_MAX_JUMP = 193;
export const FOREST_BOAR_HEALTH = 3;
export const FOREST_MONKEY_WARNING_MS = 520;
export const FOREST_MONKEY_FLIGHT_MS = 570;
// Deadline is set at release, so the next warning is part of the interval.
export const FOREST_MONKEY_RELEASE_INTERVAL_MS = (2900 + FOREST_MONKEY_WARNING_MS) / 1.20;
export const FOREST_MONKEY_RECOVERY_MS = FOREST_MONKEY_RELEASE_INTERVAL_MS - FOREST_MONKEY_WARNING_MS;
export const forestDistance = (a: ForestPosition, b: ForestPosition): number => Math.hypot(a.x - b.x, a.y - b.y);
export function forestUnit(x: number, y: number): ForestPosition {
  const d = Math.hypot(x, y);
  return d > 0 ? { x: x / d, y: y / d } : { x: 0, y: 0 };
}

export function pickForestJump<T extends ForestPosition>(from: ForestPosition, direction: ForestPosition,
  targets: readonly T[], maxRange = FOREST_MAX_JUMP): T | undefined {
  let nearest: T | undefined, best = Infinity;
  for (const target of targets) {
    const d = forestDistance(from, target);
    if (d < 40 || d > maxRange) continue;
    const cosine = ((target.x - from.x) * direction.x + (target.y - from.y) * direction.y) / d;
    if (cosine < .57) continue;
    const cost = d + 56 * (1 - cosine);
    if (cost < best) { best = cost; nearest = target; }
  }
  return nearest;
}

export function forestBladeReaches(hero: ForestPosition, enemy: ForestPosition, direction: ForestPosition): boolean {
  const d = forestDistance(hero, enemy);
  return d <= 102 && (d < 25 || (enemy.x - hero.x) * direction.x + (enemy.y - hero.y) * direction.y > d * .48);
}
