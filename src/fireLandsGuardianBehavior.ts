/** Guardian coordinates use the original 1400 × 1050 illustration reference. */
export interface GuardianPoint { x: number; y: number }
export type GuardianMode = 'patrol' | 'chase' | 'return';
export interface GuardianTerritory { west: number; east: number; north: number; south: number }
export interface GuardianStation {
  id: 'quarry' | 'watch' | 'crossroads' | 'portal';
  territory: GuardianTerritory;
  patrol: readonly GuardianPoint[];
}
export interface GuardianState extends GuardianPoint {
  station: GuardianStation;
  mode: GuardianMode;
  targetIndex: number;
  stamina: number;
  rest: number;
  attackCooldown: number;
  repelRemaining: number;
  repelDirection: GuardianPoint;
  direction: 'front' | 'back';
  flipX: boolean;
  stride: number;
  moving: boolean;
  trail: GuardianPoint[];
}

/** One sentry per interior platform; no sentries on the entry or volcano islands. */
export const OBSIDIAN_GUARDIAN_STATIONS = [
  {
    id: 'quarry', territory: { west: 982, east: 1059, north: 768, south: 844 },
    patrol: [{ x: 1003, y: 788 }, { x: 1031, y: 790 }, { x: 1041, y: 814 }, { x: 1006, y: 824 }]
  },
  {
    id: 'watch', territory: { west: 1107, east: 1169, north: 506, south: 534 },
    patrol: [{ x: 1121, y: 516 }, { x: 1137, y: 518 }, { x: 1150, y: 527 }, { x: 1127, y: 527 }]
  },
  {
    id: 'crossroads', territory: { west: 697, east: 795, north: 334, south: 378 },
    patrol: [{ x: 724, y: 345 }, { x: 760, y: 346 }, { x: 770, y: 369 }, { x: 727, y: 367 }]
  },
  {
    id: 'portal', territory: { west: 1167, east: 1221, north: 254, south: 278 },
    patrol: [{ x: 1179, y: 263 }, { x: 1189, y: 255 }, { x: 1192, y: 262 }, { x: 1184, y: 268 }]
  }
] as const satisfies readonly GuardianStation[];
const AWARENESS = 38;
const ESCAPE_DISTANCE = 57;
const STAMINA_MS = 3200;
const REST_MS = 1900;
const CONTACT = 10;
const DAMAGE_COOLDOWN_MS = 1500;
const dist = (a: GuardianPoint, b: GuardianPoint) => Math.hypot(a.x - b.x, a.y - b.y);

export const isGuardianTerritory = (point: GuardianPoint, station: GuardianStation): boolean => {
  const { west, east, north, south } = station.territory;
  return point.x >= west && point.x <= east && point.y >= north && point.y <= south;
};

export function createGuardianState(station: GuardianStation): GuardianState {
  return {
    ...station.patrol[0], station, mode: 'patrol', targetIndex: 1,
    stamina: 0, rest: 0, attackCooldown: 0, repelRemaining: 0, repelDirection: { x: 0, y: 0 }, direction: 'front',
    flipX: false, stride: 0, moving: false, trail: []
  };
}

export const FORGE_PULSE_RADIUS = 42;
export const FORGE_PULSE_HALF_ANGLE = 0.8;
const FORGE_STAGGER_MS = 1450;
const FORGE_PUSH_MS = 220;
const FORGE_PUSH_SPEED = 125;

/** A short wave stops on blocked ground and can only displace—not damage—a sentry. */
export function repelGuardian(
  state: GuardianState, caster: GuardianPoint, forward: GuardianPoint,
  safeGround: (point: GuardianPoint) => boolean
): boolean {
  const x = state.x - caster.x, y = state.y - caster.y;
  const length = Math.hypot(x, y);
  if (length > FORGE_PULSE_RADIUS) return false;
  const direction = length < 0.1 ? forward : { x: x / length, y: y / length };
  if (direction.x * forward.x + direction.y * forward.y < Math.cos(FORGE_PULSE_HALF_ANGLE)) return false;
  const samples = Math.ceil(length / 1.5);
  for (let i = 1; i < samples; i++) {
    if (!safeGround({ x: caster.x + x * i / samples, y: caster.y + y * i / samples })) return false;
  }
  state.mode = 'return';
  state.rest = FORGE_STAGGER_MS;
  state.attackCooldown = FORGE_STAGGER_MS;
  state.repelRemaining = FORGE_STAGGER_MS;
  state.repelDirection = direction;
  state.stamina = 0;
  // Keep the original breadcrumb path reachable by retracing the push.
  state.trail.push({ x: state.x, y: state.y });
  return true;
}

/** Advance a small, bounded AI step. Returns true only for a new contact hit. */
export function stepGuardian(
  state: GuardianState, player: GuardianPoint, delta: number,
  safeGround: (point: GuardianPoint) => boolean, targetIsSafe = false
): boolean {
  const ms = Math.max(0, Math.min(delta, 50));
  if (!ms) return false;
  const station = state.station;
  const isAllowed = (point: GuardianPoint): boolean => isGuardianTerritory(point, station) && safeGround(point);
  state.rest = Math.max(0, state.rest - ms);
  state.attackCooldown = Math.max(0, state.attackCooldown - ms);
  if (state.repelRemaining > 0) {
    // At most a one-pixel step prevents tunnelling through narrow cracks.
    const pushTime = Math.max(0, state.repelRemaining - (FORGE_STAGGER_MS - FORGE_PUSH_MS));
    let distance = FORGE_PUSH_SPEED * Math.min(ms, pushTime) / 1000;
    state.repelRemaining = Math.max(0, state.repelRemaining - ms);
    state.moving = false;
    while (distance > 0.001) {
      const by = Math.min(1, distance);
      const next = { x: state.x + state.repelDirection.x * by, y: state.y + state.repelDirection.y * by };
      if (!isAllowed(next)) break;
      state.trail.push({ x: state.x, y: state.y });
      state.x = next.x;
      state.y = next.y;
      distance -= by;
    }
    return false;
  }
  const targetable = !targetIsSafe && isGuardianTerritory(player, station);
  const range = dist(state, player);
  if (state.mode === 'chase') {
    state.stamina -= ms;
    if (!targetable || range > ESCAPE_DISTANCE || state.stamina <= 0) {
      state.mode = 'return';
      state.rest = REST_MS;
    }
  } else if (state.mode === 'patrol' && state.rest === 0 && targetable && range <= AWARENESS) {
    state.mode = 'chase';
    state.trail.length = 0;
    state.stamina = STAMINA_MS;
  }
  // Retrace the safe route when pursuit ends, rather than trying to cut
  // through a crack or obstacle directly to the next patrol waypoint.
  if (state.mode === 'return' && state.trail.length) {
    let budget = 38 * ms / 1000;
    const start = { x: state.x, y: state.y };
    while (budget > 0.001 && state.trail.length) {
      const previous = state.trail.at(-1)!;
      const distance = dist(state, previous);
      const ratio = distance > budget ? budget / distance : 1;
      const next = {
        x: state.x + (previous.x - state.x) * ratio,
        y: state.y + (previous.y - state.y) * ratio
      };
      if (!isAllowed(next)) { state.trail.length = 0; break; }
      state.x = next.x;
      state.y = next.y;
      budget -= Math.min(distance, budget);
      if (ratio === 1) state.trail.pop();
    }
    const dx = state.x - start.x, dy = state.y - start.y;
    state.moving = Math.hypot(dx, dy) > 0.001;
    if (state.moving) {
      if (Math.abs(dy) > 0.05) state.direction = dy < 0 ? 'back' : 'front';
      if (Math.abs(dx) > 0.05) state.flipX = dx < 0;
      state.stride += ms;
    }
    return false;
  }
  const pace = state.mode === 'chase' ? 45 : state.mode === 'return' ? 38 : 17;
  const target = state.mode === 'chase' ? player : station.patrol[state.targetIndex];
  const distance = dist(state, target);
  state.moving = false;
  if (distance > 0.25 && !(state.mode === 'chase' && range <= CONTACT * 0.8)) {
    const length = Math.min(distance, pace * ms / 1000);
    const dx = (target.x - state.x) / distance * length;
    const dy = (target.y - state.y) / distance * length;
    const next = [{ x: state.x + dx, y: state.y + dy }, { x: state.x + dx, y: state.y }, { x: state.x, y: state.y + dy }]
      .find(point => dist(state, point) > 0.01 && isAllowed(point));
    if (next) {
      if (state.mode === 'chase') state.trail.push({ x: state.x, y: state.y });
      if (Math.abs(dy) > 0.05) state.direction = dy < 0 ? 'back' : 'front';
      if (Math.abs(dx) > 0.05) state.flipX = dx < 0;
      state.x = next.x;
      state.y = next.y;
      state.stride += ms;
      state.moving = true;
    }
  }
  if (state.mode !== 'chase' && dist(state, target) < 0.3) {
    state.targetIndex = (state.targetIndex + 1) % station.patrol.length;
    state.mode = 'patrol';
  }
  if (state.mode === 'chase' && state.attackCooldown === 0 && dist(state, player) <= CONTACT
    && [0.25, 0.5, 0.75].every(t => isAllowed({
      x: state.x + (player.x - state.x) * t, y: state.y + (player.y - state.y) * t
    }))) {
    state.attackCooldown = DAMAGE_COOLDOWN_MS;
    return true;
  }
  return false;
}
