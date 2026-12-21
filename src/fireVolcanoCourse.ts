/** Deterministic collision and encounter model for La Fragua del Volcán.
 * Positions use a 960×540 logical viewport; the player is anchored at the feet. */
export const VOLCANO_WIDTH = 7550;
export const VOLCANO_HEIGHT = 540;
export const VOLCANO_LAVA_Y = 484;
export const VOLCANO_PLAYER_HALF_WIDTH = 13;
export const VOLCANO_PLAYER_HEIGHT = 42;

export interface VolcanoSolid { x: number; y: number; w: number; h: number; oneWay?: boolean }
export const VOLCANO_FLOORS: readonly VolcanoSolid[] = [
  { x: 0, y: 426, w: 517, h: 114 },
  { x: 615, y: 404, w: 420, h: 136 },
  { x: 1130, y: 426, w: 382, h: 114 },
  { x: 1619, y: 405, w: 586, h: 135 },
  { x: 2308, y: 378, w: 369, h: 162 },
  { x: 2785, y: 408, w: 420, h: 132 },
  { x: 3309, y: 383, w: 591, h: 157 },
  // Basalt islands across the lava lake, with quiet ledges between paired vents.
  { x: 3983, y: 403, w: 120, h: 137 },
  { x: 4193, y: 385, w: 112, h: 155 },
  { x: 4402, y: 406, w: 130, h: 134 },
  { x: 4628, y: 385, w: 120, h: 155 },
  { x: 4835, y: 392, w: 225, h: 148 },
  // Lift exit and landing before the last gauntlet.
  { x: 5380, y: 318, w: 329, h: 222 },
  { x: 5787, y: 396, w: 676, h: 144 },
  { x: 6561, y: 412, w: 207, h: 128 },
  { x: 6872, y: 382, w: 182, h: 158 },
  { x: 7155, y: 383, w: 395, h: 157 }
];
export const VOLCANO_STONES: readonly VolcanoSolid[] = [
  { x: 284, y: 391, w: 55, h: 35 },
  { x: 733, y: 367, w: 65, h: 37 },
  { x: 1294, y: 392, w: 74, h: 34 },
  { x: 2460, y: 343, w: 65, h: 35 },
  { x: 2940, y: 371, w: 62, h: 37 },
  { x: 3419, y: 346, w: 67, h: 37 },
  { x: 5508, y: 280, w: 63, h: 38 },
  { x: 6660, y: 380, w: 50, h: 32 }
];
export const VOLCANO_CRATE = { x: 1735, y: 359, w: 59, h: 46 };
export const VOLCANO_PLATE = { x: 1930, y: 405, w: 100 };
export const VOLCANO_GATE = { x: 2083, y: 128, w: 36, h: 277 };
export const VOLCANO_JEWEL = { x: 7425, y: 331, floorY: 383 };
export const VOLCANO_SECTIONS = [
  { start: 0, end: 1130, title: 'El puente quebrado' },
  { start: 1130, end: 2308, title: 'La forja dormida' },
  { start: 2308, end: 3900, title: 'El corazón de la montaña' },
  { start: 3900, end: 5100, title: 'Las islas de basalto' },
  { start: 5100, end: 5787, title: 'El ascensor de lava' },
  { start: 5787, end: VOLCANO_WIDTH, title: 'La galería de las brasas' }
] as const;
export function volcanoSection(x: number) {
  return VOLCANO_SECTIONS.find(section => x < section.end) ?? VOLCANO_SECTIONS.at(-1)!;
}
export const VOLCANO_CHECKPOINTS = [
  { x: 105, y: 426, title: 'La Fragua del Volcán' },
  { x: 1178, y: 426, title: 'La forja dormida' },
  { x: 2339, y: 378, title: 'El corazón de la montaña' },
  { x: 3824, y: 383, title: 'Refugio de basalto' },
  { x: 4910, y: 392, title: 'Refugio del ascensor' },
  { x: 5885, y: 396, title: 'Refugio de las brasas' }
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
  { x: 3575, y: 109, endY: 383, cycle: 3.6, offset: 1.75 },
  { x: 4046, y: 403, endY: 109, cycle: 3.8, offset: 1.13 },
  { x: 4265, y: 113, endY: 385, cycle: 4.1, offset: 1.97 },
  { x: 4478, y: 406, endY: 132, cycle: 3.9, offset: 2.71 },
  { x: 4703, y: 107, endY: 385, cycle: 4.4, offset: 0.62 },
  { x: 5629, y: 318, endY: 106, cycle: 3.8, offset: 1.8 },
  { x: 6493, y: 465, endY: 142, cycle: 4.7, offset: 1.92 },
  { x: 6729, y: 124, endY: 412, cycle: 3.8, offset: 2.02 },
  { x: 6923, y: 382, endY: 114, cycle: 4.4, offset: 3.1 },
  { x: 7077, y: 104, endY: 465, cycle: 4.5, offset: 0.51 }
];
// Keep encounter timing identical, but the air remains empty until launch.
const LAUNCH_PHASE = 0.76;
const FLIGHT_SPEED = 235;
const RADIUS = 15;
export interface VolcanoLift { x: number; w: number; h: number; top: number; bottom: number; period: number; offset: number }
export const VOLCANO_LIFTS: readonly VolcanoLift[] = [
  { x: 5143, w: 134, h: 20, top: 303, bottom: 420, period: 7.4, offset: 0.28 }
];
export const VOLCANO_COVERS = [
  { x: 5941, y: 339, w: 56, h: 57, min: 5887, max: 6359 }
] as const;
export interface VolcanoFireLane { x: number; y: number; endX: number; cycle: number; offset: number }
export const VOLCANO_FIRE_LANES: readonly VolcanoFireLane[] = [
  // The head-high lane on the rail is countered by the pushable basalt shield.
  { x: 6431, y: 367, endX: 5902, cycle: 4.4, offset: 0.82 },
  // This shorter airborne lane crosses the middle of the final stepping-stone challenge.
  { x: 7025, y: 332, endX: 6812, cycle: 3.65, offset: 1.49 }
];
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

const cycleTime=(seconds:number,offset:number,period:number)=>
  ((seconds+offset)%period+period)%period;
export function volcanoLiftSolid(lift:VolcanoLift,seconds:number):VolcanoSolid {
  const phase=cycleTime(seconds,lift.offset,lift.period)/lift.period;
  const t=phase<.21?0:phase<.45?(phase-.21)/.24:phase<.70?1:phase<.94?1-(phase-.70)/.24:0;
  const eased=t*t*(3-2*t);
  return {x:lift.x,y:lift.bottom+(lift.top-lift.bottom)*eased,w:lift.w,h:lift.h,oneWay:true};
}
export function volcanoFireLaneX(lane:VolcanoFireLane,seconds:number,coverXs:readonly number[]):number|null {
  const phase=cycleTime(seconds,lane.offset,lane.cycle);
  if(phase<LAUNCH_PHASE)return null;
  const dir=Math.sign(lane.endX-lane.x),travel=(phase-LAUNCH_PHASE)*FLIGHT_SPEED;
  if(travel>Math.abs(lane.endX-lane.x))return null;
  const x=lane.x+dir*travel;
  // A ball that reaches the shield is absorbed rather than damaging through it.
  for(let i=0;i<VOLCANO_COVERS.length;i++){
    const c=VOLCANO_COVERS[i],left=coverXs[i]??c.x,right=left+c.w;
    if(lane.y<c.y-RADIUS||lane.y>c.y+c.h+RADIUS)continue;
    if(dir<0&&right<=lane.x&&x-RADIUS<=right)return null;
    if(dir>0&&left>=lane.x&&x+RADIUS>=left)return null;
  }
  return x;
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
  coverXs: number[];
  pushing: boolean;
  gateOpen: boolean;
  checkpoint: number;
  hearts: number;
  invulnerable: number;
  hitCount: number;
  defeated: boolean;
  clock: number;
  completed: boolean;
}

export function createVolcanoState(): VolcanoState {
  const start = VOLCANO_CHECKPOINTS[0];
  return { x: start.x, feet: start.y, vx: 0, vy: 0, face: 1, grounded: true,
    coyote: COYOTE, jumpBuffer: 0, crateX: VOLCANO_CRATE.x, coverXs: VOLCANO_COVERS.map(c=>c.x), pushing: false, gateOpen: false,
    checkpoint: 0, hearts: 3, invulnerable: 0, hitCount: 0, defeated: false,
    clock: 0, completed: false };
}

/** Consume the scene's defeat latch without rebuilding cleared machinery. */
export function retryVolcanoAtCheckpoint(state: VolcanoState): void {
  const marker = VOLCANO_CHECKPOINTS[state.checkpoint] ?? VOLCANO_CHECKPOINTS[0];
  state.x = marker.x;
  state.feet = marker.y;
  state.vx = state.vy = 0;
  state.face = 1;
  state.grounded = true;
  state.coyote = COYOTE;
  state.jumpBuffer = 0;
  state.pushing = false;
  state.hearts = 3;
  state.invulnerable = 1.65;
  state.defeated = false;
  state.completed = false;
}

const clamp = (x: number, min: number, max: number): number => Math.min(max, Math.max(min, x));
const moveToward = (x: number, goal: number, maxDelta: number): number =>
  x + clamp(goal - x, -maxDelta, maxDelta);
const overlaps = (a: number, b: number, c: number, d: number): boolean =>
  a < d - 0.001 && b > c + 0.001;

function loseVolcanoRun(state: VolcanoState): void {
  state.hearts = 0;
  state.defeated = true;
  state.vx = 0;
  state.vy = 0;
  state.pushing = false;
}

function crateSolid(state: VolcanoState): VolcanoSolid {
  return { ...VOLCANO_CRATE, x: state.crateX };
}

function stepVolcano(state: VolcanoState, dt: number, axis: -1 | 0 | 1): void {
  const previousClock=state.clock;
  state.clock += dt;
  const lifts=VOLCANO_LIFTS.filter(lift=>Math.abs(state.x-(lift.x+lift.w/2))<lift.w+44);
  for(const lift of lifts){
    const deck=volcanoLiftSolid(lift,previousClock);
    if(state.grounded&&Math.abs(state.feet-deck.y)<.012&&
      overlaps(state.x-VOLCANO_PLAYER_HALF_WIDTH,state.x+VOLCANO_PLAYER_HALF_WIDTH,deck.x,deck.x+deck.w))
      state.feet=volcanoLiftSolid(lift,state.clock).y;
  }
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

  const shields=VOLCANO_COVERS.map((cover,i)=>{
    const x=state.coverXs[i];
    const touches=overlaps(nextX-VOLCANO_PLAYER_HALF_WIDTH,nextX+VOLCANO_PLAYER_HALF_WIDTH,x,x+cover.w);
    if(touches&&axis&&state.grounded&&overlaps(oldFeet-VOLCANO_PLAYER_HEIGHT,oldFeet,cover.y,cover.y+cover.h)&&
        (axis>0&&stepX>0&&oldX<x+cover.w/2||axis<0&&stepX<0&&oldX>x+cover.w/2)){
      const pushed=clamp(x+axis*132*dt,cover.min,cover.max);
      state.pushing=state.pushing||Math.abs(pushed-x)>.001;
      state.coverXs[i]=pushed;
    }
    return {x:state.coverXs[i],y:cover.y,w:cover.w,h:cover.h};
  });
  const solids:VolcanoSolid[]=[...fixed,crateSolid(state),...shields,...lifts.map(lift=>volcanoLiftSolid(lift,state.clock))];
  for (const solid of solids) {
    if (solid.oneWay || !overlaps(oldFeet - VOLCANO_PLAYER_HEIGHT, oldFeet, solid.y, solid.y + solid.h) ||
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
  for (const solid of solids) {
    if (!overlaps(nextX - VOLCANO_PLAYER_HALF_WIDTH, nextX + VOLCANO_PLAYER_HALF_WIDTH,
      solid.x, solid.x + solid.w)) continue;
    if (state.vy >= 0 && oldFeet <= solid.y + 0.001 && nextFeet >= solid.y) {
      nextFeet = solid.y;
      state.grounded = true;
    } else if (!solid.oneWay && state.vy < 0 && oldFeet - VOLCANO_PLAYER_HEIGHT >= solid.y + solid.h &&
      nextFeet - VOLCANO_PLAYER_HEIGHT <= solid.y + solid.h) {
      nextFeet = solid.y + solid.h + VOLCANO_PLAYER_HEIGHT;
      state.vy = 0;
    }
  }
  state.feet = nextFeet;
  if (state.grounded) state.vy = 0;

  if (state.feet > VOLCANO_LAVA_Y + 2) {
    loseVolcanoRun(state);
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
    const airborne: {x:number;y:number}[]=[];
    for(const vent of VOLCANO_VENTS){
      if(Math.abs(vent.x-state.x)>VOLCANO_PLAYER_HALF_WIDTH+RADIUS)continue;
      const {projectileY}=volcanoVentState(vent,state.clock);
      if(projectileY!==null)airborne.push({x:vent.x,y:projectileY});
    }
    for(const lane of VOLCANO_FIRE_LANES){
      if(Math.abs(lane.y-state.feet)>VOLCANO_PLAYER_HEIGHT+RADIUS)continue;
      const x=volcanoFireLaneX(lane,state.clock,state.coverXs);
      if(x!==null)airborne.push({x,y:lane.y});
    }
    for(const projectile of airborne){
      const nearestX=clamp(projectile.x,state.x-VOLCANO_PLAYER_HALF_WIDTH,state.x+VOLCANO_PLAYER_HALF_WIDTH);
      const nearestY=clamp(projectile.y,state.feet-VOLCANO_PLAYER_HEIGHT,state.feet);
      if((nearestX-projectile.x)**2+(nearestY-projectile.y)**2>RADIUS**2)continue;
      state.hitCount++;
      state.hearts--;
      if(state.hearts<=0)loseVolcanoRun(state);
      else {
        state.invulnerable=1.18;
        state.vx=state.x<=projectile.x?-124:124;
        state.vy=-160;state.grounded=false;state.coyote=0;
      }
      break;
    }
  }
  if (!state.defeated && state.gateOpen && Math.abs(state.x - VOLCANO_JEWEL.x) <= 27 &&
      Math.abs(state.feet - VOLCANO_JEWEL.floorY) < 48) state.completed = true;
}

/** Deterministic with small substeps to avoid clipping through ledges. */
export function advanceVolcano(
  state: VolcanoState, seconds: number, axis: -1 | 0 | 1, jumpPressed = false
): void {
  if (state.completed || state.defeated) return;
  if (jumpPressed) state.jumpBuffer = JUMP_BUFFER;
  let remaining = clamp(seconds, 0, 0.08);
  while (remaining > 0.00001 && !state.completed && !state.defeated) {
    const dt = Math.min(remaining, MAX_STEP);
    stepVolcano(state, dt, axis);
    remaining -= dt;
  }
}
