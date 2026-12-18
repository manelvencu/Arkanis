/** Guardian coordinates use the original 1400 × 1050 illustration reference. */
export interface GuardianPoint { x: number; y: number }
export type GuardianMode = 'patrol' | 'chase' | 'return';
export interface GuardianState extends GuardianPoint {
  mode: GuardianMode;
  targetIndex: number;
  stamina: number;
  rest: number;
  attackCooldown: number;
  direction: 'front' | 'back';
  flipX: boolean;
  stride: number;
  moving: boolean;
}

export const OBSIDIAN_GUARDIAN_PATROL: readonly GuardianPoint[] = [
  { x: 1003, y: 788 }, { x: 1031, y: 790 }, { x: 1041, y: 814 },
  { x: 1006, y: 824 }
];
const TERRITORY = { west: 982, east: 1059, north: 768, south: 844 };
const AWARENESS = 38;
const ESCAPE_DISTANCE = 57;
const STAMINA_MS = 3200;
const REST_MS = 1900;
const CONTACT = 10;
const DAMAGE_COOLDOWN_MS = 1500;
const dist = (a: GuardianPoint, b: GuardianPoint) => Math.hypot(a.x - b.x, a.y - b.y);

export const isGuardianTerritory = (point: GuardianPoint): boolean =>
  point.x >= TERRITORY.west && point.x <= TERRITORY.east
  && point.y >= TERRITORY.north && point.y <= TERRITORY.south;

export function createGuardianState(): GuardianState {
  return {
    ...OBSIDIAN_GUARDIAN_PATROL[0], mode: 'patrol', targetIndex: 1,
    stamina: 0, rest: 0, attackCooldown: 0, direction: 'front',
    flipX: false, stride: 0, moving: false
  };
}

/** Advance a small, bounded AI step. Returns true only for a new contact hit. */
export function stepGuardian(
  state: GuardianState, player: GuardianPoint, delta: number,
  safeGround: (point: GuardianPoint) => boolean, targetIsSafe = false
): boolean {
  const ms = Math.max(0, Math.min(delta, 50));
  if (!ms) return false;
  const isAllowed = (point: GuardianPoint): boolean => isGuardianTerritory(point) && safeGround(point);
  state.rest = Math.max(0, state.rest - ms);
  state.attackCooldown = Math.max(0, state.attackCooldown - ms);
  const targetable = !targetIsSafe && isGuardianTerritory(player);
  const range = dist(state, player);
  if (state.mode === 'chase') {
    state.stamina -= ms;
    if (!targetable || range > ESCAPE_DISTANCE || state.stamina <= 0) {
      state.mode = 'return';
      state.rest = REST_MS;
    }
  } else if (state.mode === 'patrol' && state.rest === 0 && targetable && range <= AWARENESS) {
    state.mode = 'chase';
    state.stamina = STAMINA_MS;
  }
  const pace = state.mode === 'chase' ? 45 : state.mode === 'return' ? 38 : 17;
  const target = state.mode === 'chase' ? player : OBSIDIAN_GUARDIAN_PATROL[state.targetIndex];
  const distance = dist(state, target);
  state.moving = false;
  if (distance > 0.25 && !(state.mode === 'chase' && range <= CONTACT * 0.8)) {
    const length = Math.min(distance, pace * ms / 1000);
    const dx = (target.x - state.x) / distance * length;
    const dy = (target.y - state.y) / distance * length;
    const next = [{ x: state.x + dx, y: state.y + dy }, { x: state.x + dx, y: state.y }, { x: state.x, y: state.y + dy }]
      .find(point => dist(state, point) > 0.01 && isAllowed(point));
    if (next) {
      if (Math.abs(dy) > 0.05) state.direction = dy < 0 ? 'back' : 'front';
      if (Math.abs(dx) > 0.05) state.flipX = dx < 0;
      state.x = next.x;
      state.y = next.y;
      state.stride += ms;
      state.moving = true;
    }
  }
  if (state.mode !== 'chase' && dist(state, target) < 0.3) {
    state.targetIndex = (state.targetIndex + 1) % OBSIDIAN_GUARDIAN_PATROL.length;
    state.mode = 'patrol';
  }
  if (state.mode === 'chase' && state.attackCooldown === 0 && dist(state, player) <= CONTACT) {
    state.attackCooldown = DAMAGE_COOLDOWN_MS;
    return true;
  }
  return false;
}
