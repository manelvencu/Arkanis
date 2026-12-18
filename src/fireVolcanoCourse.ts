/** Deterministic collision and encounter model for La Fragua del Volcán.
 * Positions use a 960×540 logical viewport; the player is anchored at the feet. */
export const VOLCANO_WIDTH = 3900;
export const VOLCANO_HEIGHT = 540;
export const VOLCANO_LAVA_Y = 484;
export const VOLCANO_PLAYER_HALF_WIDTH = 13;
export const VOLCANO_PLAYER_HEIGHT = 42;

export interface VolcanoSolid { x: number; y: number; w: number; h: number }
export const VOLCANO_FLOORS: readonly VolcanoSolid[] = [
  { x: 0, y: 426, w: 517, h: 114 },
  { x: 615, y: 404, w: 420, h: 136 },
  { x: 1130, y: 426, w: 382, h: 114 },
  { x: 1619, y: 405, w: 586, h: 135 },
  { x: 2308, y: 378, w: 369, h: 162 },
  { x: 2785, y: 408, w: 420, h: 132 },
  { x: 3309, y: 383, w: 591, h: 157 }
];
export const VOLCANO_STONES: readonly VolcanoSolid[] = [
  { x: 284, y: 391, w: 55, h: 35 },
  { x: 733, y: 367, w: 65, h: 37 },
  { x: 1294, y: 392, w: 74, h: 34 },
  { x: 2460, y: 343, w: 65, h: 35 },
  { x: 2940, y: 371, w: 62, h: 37 },
  { x: 3419, y: 346, w: 67, h: 37 }
];
export const VOLCANO_CRATE = { x: 1735, y: 359, w: 59, h: 46 };
export const VOLCANO_PLATE = { x: 1930, y: 405, w: 100 };
export const VOLCANO_GATE = { x: 2083, y: 128, w: 36, h: 277 };
export const VOLCANO_JEWEL = { x: 3725, y: 331 };
export const VOLCANO_CHECKPOINTS = [
  { x: 105, y: 426, title: 'La Fragua del Volcán' },
  { x: 1178, y: 426, title: 'La forja dormida' },
  { x: 2339, y: 378, title: 'El corazón de la montaña' }
] as const;

export interface VolcanoVent {
  x: number; y: number; endY: number; cycle: number; offset: number
}
export const VOLCANO_VENTS: readonly VolcanoVent[] = [
  { x: 873, y: 403, endY: 94, cycle: 3.6, offset: 0.31 },
  { x: 1404, y: 117, endY: 426, cycle: 3.7, offset: 1.06 },
  { x: 2167, y: 404, endY: 108, cycle: 3.8, offset: 1.72 },
  { x: 2609, y: 115, endY: 378, cycle: 3.5, offset: 2.43 },
  { x: 2837, y: 407, endY: 101, cycle: 3.8, offset: 1.28 },
  { x: 3071, y: 109, endY: 408, cycle: 3.5, offset: 2.2 },
  { x: 3358, y: 382, endY: 103, cycle: 3.75, offset: 0.87 },
  { x: 3575, y: 109, endY: 383, cycle: 3.6, offset: 1.75 }
];
// Keep encounter timing identical, but the air remains empty until launch.
const LAUNCH_PHASE = 0.76;
const FLIGHT_SPEED = 235;
const RADIUS = 15;
const MAX_SPEED = 262;
const JUMP_SPEED = 510;
const GRAVITY = 1340;
const COYOTE = 0.088;
const JUMP_BUFFER = 0.11;
const MAX_STEP = 1 / 120;

export interface VolcanoVentState {
  projectileY: number | null;
}

export function volcanoVentState(vent: VolcanoVent, seconds: number): VolcanoVentState {
  const phase = ((seconds + vent.offset) % vent.cycle + vent.cycle) % vent.cycle;
  if (phase < LAUNCH_PHASE) return { projectileY: null };
  const travel = (phase - LAUNCH_PHASE) * FLIGHT_SPEED;
  const length = Math.abs(vent.endY - vent.y);
  return {
    projectileY: travel <= length ? vent.y + Math.sign(vent.endY - vent.y) * travel : null
  };
}

export interface VolcanoState {
  x: number;
  feet: number;
  vx: number;
  vy: number;
  face: -1 | 1;
  grounded: boolean;
  coyote: number;
  jumpBuffer: number;
  crateX: number;
  pushing: boolean;
  gateOpen: boolean;
  checkpoint: number;
  hearts: number;
  invulnerable: number;
  hitCount: number;
  respawnCount: number;
  clock: number;
  completed: boolean;
}

export function createVolcanoState(): VolcanoState {
  const start = VOLCANO_CHECKPOINTS[0];
  return { x: start.x, feet: start.y, vx: 0, vy: 0, face: 1, grounded: true,
    coyote: COYOTE, jumpBuffer: 0, crateX: VOLCANO_CRATE.x, pushing: false, gateOpen: false,
    checkpoint: 0, hearts: 3, invulnerable: 0, hitCount: 0, respawnCount: 0,
    clock: 0, completed: false };
}

const clamp = (x: number, min: number, max: number): number => Math.min(max, Math.max(min, x));
const moveToward = (x: number, goal: number, maxDelta: number): number =>
  x + clamp(goal - x, -maxDelta, maxDelta);
const overlaps = (a: number, b: number, c: number, d: number): boolean =>
  a < d - 0.001 && b > c + 0.001;

function respawn(state: VolcanoState): void {
  const point = VOLCANO_CHECKPOINTS[state.checkpoint];
  state.x = point.x;
  state.feet = point.y;
  state.vx = 0;
  state.vy = 0;
  state.face = 1;
  state.grounded = true;
  state.coyote = COYOTE;
  state.jumpBuffer = 0;
  state.pushing = false;
  state.hearts = 3;
  state.invulnerable = 1.2;
  state.respawnCount++;
  if (!state.gateOpen) state.crateX = VOLCANO_CRATE.x;
}

function crateSolid(state: VolcanoState): VolcanoSolid {
  return { ...VOLCANO_CRATE, x: state.crateX };
}

function stepVolcano(state: VolcanoState, dt: number, axis: -1 | 0 | 1): void {
  state.clock += dt;
  state.invulnerable = Math.max(0, state.invulnerable - dt);
  state.jumpBuffer = Math.max(0, state.jumpBuffer - dt);
  state.coyote = state.grounded ? COYOTE : Math.max(0, state.coyote - dt);
  if (state.jumpBuffer > 0 && state.coyote > 0) {
    state.vy = -JUMP_SPEED;
    state.grounded = false;
    state.coyote = state.jumpBuffer = 0;
  }

  if (axis) state.face = axis;
  state.vx = moveToward(state.vx, axis * MAX_SPEED, (axis ? 1850 : 2320) * dt);
  state.pushing = false;
  const fixed = state.gateOpen ? [...VOLCANO_FLOORS, ...VOLCANO_STONES] :
    [...VOLCANO_FLOORS, ...VOLCANO_STONES, VOLCANO_GATE];
  const oldX = state.x;
  const oldFeet = state.feet;
  const stepX = state.vx * dt;
  let nextX = clamp(oldX + stepX, 15, VOLCANO_WIDTH - 15);

  const crateTouches = overlaps(nextX - VOLCANO_PLAYER_HALF_WIDTH, nextX + VOLCANO_PLAYER_HALF_WIDTH,
    state.crateX, state.crateX + VOLCANO_CRATE.w);
  if (crateTouches && axis && state.grounded &&
      overlaps(oldFeet - VOLCANO_PLAYER_HEIGHT, oldFeet, VOLCANO_CRATE.y, VOLCANO_CRATE.y + VOLCANO_CRATE.h)) {
    const currentCenter = state.crateX + VOLCANO_CRATE.w / 2;
    const playerIsPushing =
      (axis > 0 && oldX < currentCenter && stepX > 0) ||
      (axis < 0 && oldX > currentCenter && stepX < 0);
    if (playerIsPushing) {
      // The stone is limited by the raised guide rails visible around the plate.
      const pushed = clamp(state.crateX + axis * 117 * dt, 1665, 1948);
      state.pushing = Math.abs(state.crateX - pushed) > 0.001;
      state.crateX = pushed;
      if (state.crateX + VOLCANO_CRATE.w / 2 >= VOLCANO_PLATE.x + 17) state.gateOpen = true;
    }
  }

  for (const solid of [...fixed, crateSolid(state)]) {
    if (!overlaps(oldFeet - VOLCANO_PLAYER_HEIGHT, oldFeet, solid.y, solid.y + solid.h) ||
        !overlaps(nextX - VOLCANO_PLAYER_HALF_WIDTH, nextX + VOLCANO_PLAYER_HALF_WIDTH, solid.x, solid.x + solid.w)) continue;
    if (stepX > 0 && oldX <= solid.x + solid.w / 2) {
      nextX = Math.min(nextX, solid.x - VOLCANO_PLAYER_HALF_WIDTH);
      state.vx = 0;
    } else if (stepX < 0 && oldX >= solid.x + solid.w / 2) {
      nextX = Math.max(nextX, solid.x + solid.w + VOLCANO_PLAYER_HALF_WIDTH);
      state.vx = 0;
    }
  }
  state.x = nextX;
  state.vy = Math.min(780, state.vy + GRAVITY * dt);
  let nextFeet = oldFeet + state.vy * dt;
  state.grounded = false;
  for (const solid of [...fixed, crateSolid(state)]) {
    if (!overlaps(nextX - VOLCANO_PLAYER_HALF_WIDTH, nextX + VOLCANO_PLAYER_HALF_WIDTH,
      solid.x, solid.x + solid.w)) continue;
    if (state.vy >= 0 && oldFeet <= solid.y + 0.001 && nextFeet >= solid.y) {
      nextFeet = solid.y;
      state.grounded = true;
    } else if (state.vy < 0 && oldFeet - VOLCANO_PLAYER_HEIGHT >= solid.y + solid.h &&
      nextFeet - VOLCANO_PLAYER_HEIGHT <= solid.y + solid.h) {
      nextFeet = solid.y + solid.h + VOLCANO_PLAYER_HEIGHT;
      state.vy = 0;
    }
  }
  state.feet = nextFeet;
  if (state.grounded) state.vy = 0;

  if (state.feet > VOLCANO_LAVA_Y + 2) {
    respawn(state);
    return;
  }
  for (let i = state.checkpoint + 1; i < VOLCANO_CHECKPOINTS.length; i++) {
    const checkpoint = VOLCANO_CHECKPOINTS[i];
    if (Math.abs(state.x - checkpoint.x) <= 30 &&
        state.feet >= checkpoint.y - 74 && state.feet <= checkpoint.y + 1) {
      state.checkpoint = i;
      state.hearts = 3;
    }
  }

  if (state.invulnerable <= 0) {
    for (const vent of VOLCANO_VENTS) {
      const { projectileY } = volcanoVentState(vent, state.clock);
      if (projectileY === null) continue;
      const nearestX = clamp(vent.x, state.x - VOLCANO_PLAYER_HALF_WIDTH, state.x + VOLCANO_PLAYER_HALF_WIDTH);
      const nearestY = clamp(projectileY, state.feet - VOLCANO_PLAYER_HEIGHT, state.feet);
      if ((nearestX - vent.x) ** 2 + (nearestY - projectileY) ** 2 > RADIUS ** 2) continue;
      state.hitCount++;
      state.hearts--;
      if (state.hearts <= 0) respawn(state);
      else {
        state.invulnerable = 1.18;
        state.vx = state.x <= vent.x ? -124 : 124;
        state.vy = -160;
        state.grounded = false;
        state.coyote = 0;
      }
      break;
    }
  }
  if (state.gateOpen && Math.abs(state.x - VOLCANO_JEWEL.x) <= 27 &&
      Math.abs(state.feet - 383) < 48) state.completed = true;
}

/** Deterministic with small substeps to avoid clipping through ledges. */
export function advanceVolcano(
  state: VolcanoState, seconds: number, axis: -1 | 0 | 1, jumpPressed = false
): void {
  if (state.completed) return;
  if (jumpPressed) state.jumpBuffer = JUMP_BUFFER;
  let remaining = clamp(seconds, 0, 0.08);
  while (remaining > 0.00001 && !state.completed) {
    const dt = Math.min(remaining, MAX_STEP);
    stepVolcano(state, dt, axis);
    remaining -= dt;
  }
}
