export type TrainingPoint = { x: number; y: number };
export type TrainingRect = TrainingPoint & { w: number; h: number };
export type TrainingSkill = 'dexterity' | 'magic' | 'strength' | 'jump';
export const TRAINING_SKILLS: readonly TrainingSkill[] = ['dexterity', 'magic', 'strength', 'jump'];
export const TRAINING_WORLD = { w: 1440, h: 900 };
export const TRAINING_GROUND = { x: 140, y: 145, w: 1158, h: 611 };
export const TRAINING_START = { x: 646, y: 434 };
export const TRAINING_CABINS = [
  { x: 368, y: 318, scene: 'CabinOneScene' },
  { x: 688, y: 318, scene: 'CabinTwoScene' },
  { x: 1008, y: 318, scene: 'CabinThreeScene' }
] as const;
export const DEXTERITY_AREA = { x: 146, y: 377, w: 350, h: 370 };
export const DEXTERITY_MARKERS: readonly TrainingPoint[] = [
  { x: 448, y: 399 }, { x: 448, y: 479 }, { x: 204, y: 479 }, { x: 204, y: 557 },
  { x: 440, y: 557 }, { x: 440, y: 633 }, { x: 204, y: 633 }, { x: 204, y: 709 }
];
export const TRAINING_BRAMBLES = [
  ...[178, 232, 286, 340, 394].map(x => ({ x, y: 438 })),
  ...[265, 319, 373, 427, 481].map(x => ({ x, y: 516 })),
  ...[178, 232, 286, 340, 394].map(x => ({ x, y: 592 })),
  ...[265, 319, 373, 427, 481].map(x => ({ x, y: 670 }))
];
export const TRAINING_POTS: readonly TrainingPoint[] = [
  { x: 548, y: 531 }, { x: 624, y: 525 }, { x: 705, y: 533 }, { x: 776, y: 554 },
  { x: 572, y: 609 }, { x: 659, y: 600 }, { x: 743, y: 625 },
  { x: 527, y: 694 }, { x: 616, y: 681 }, { x: 728, y: 704 }
];
export const TRAINING_COINS: readonly TrainingPoint[] = [
  { x: 191, y: 333 }, { x: 523, y: 332 }, { x: 478, y: 452 }, { x: 369, y: 480 },
  { x: 276, y: 480 }, { x: 172, y: 552 }, { x: 310, y: 553 }, { x: 467, y: 606 },
  { x: 387, y: 626 }, { x: 284, y: 636 }, { x: 180, y: 713 },
  { x: 525, y: 738 }, { x: 645, y: 719 }, { x: 785, y: 682 },
  { x: 946, y: 698 }, { x: 1147, y: 708 }
];
// The jump is in the upper-right clearing; strength is in the lower-right corral.
export const TRAINING_BLOCK = { x: 1055, y: 712 };
export const TRAINING_PLATE = { x: 1055, y: 650 };
export const TRAINING_GATE = { x: 1055, y: 595 };
export const TRAINING_REWARD = { x: 1055, y: 567 };
export const TRAINING_ARCH = { x: 1215, y: 357 };
export const TRAINING_LOG = { x: 1010, y: 420, w: 117, h: 14 };
export const TRAINING_LOG_DISPLAY = { w: 122, h: 43.5 };
export const TRAINING_BLOCK_LANE = { x: 950, y: 640, w: 208, h: 100 };
// A closed corral back replaces the previous cabin back wall.
export const TRAINING_GATE_WALLS: readonly TrainingPoint[] = [
  ...[600, 573, 546].flatMap(y => [{ x: 983, y }, { x: 1127, y }]),
  ...[1012, 1041, 1070, 1099].map(x => ({ x, y: 546 }))
];
export const TRAINING_JUMP_MS = 490;
export const TRAINING_JUMP_SPEED = 230;
export const TRAINING_JUMP_HEIGHT = 53;
export const TRAINING_LOG_CLEARANCE = 24;
export const TRAINING_FOOT_RADIUS = 9;

export function insideTrainingRect(point: TrainingPoint, rect: TrainingRect, margin = 0): boolean {
  return point.x >= rect.x - margin && point.x <= rect.x + rect.w + margin
    && point.y >= rect.y - margin && point.y <= rect.y + rect.h + margin;
}

export function trainingDistance(a: TrainingPoint, b: TrainingPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function advanceDexterity(point: TrainingPoint, next: number): number {
  if (next >= DEXTERITY_MARKERS.length) return next;
  if (!insideTrainingRect(point, DEXTERITY_AREA, 6)) return 0;
  return trainingDistance(point, DEXTERITY_MARKERS[next]) <= 20 ? next + 1 : next;
}

export function trainingJumpHeight(elapsed: number): number {
  const phase = Math.max(0, Math.min(1, elapsed / TRAINING_JUMP_MS));
  return Math.sin(Math.PI * phase) * TRAINING_JUMP_HEIGHT;
}

export function clearedTrainingLog(start: TrainingPoint, finish: TrainingPoint, overLog: boolean): boolean {
  if (!overLog || finish.x < TRAINING_LOG.x - TRAINING_LOG.w / 2 + 8
    || finish.x > TRAINING_LOG.x + TRAINING_LOG.w / 2 - 8) return false;
  const top = TRAINING_LOG.y - TRAINING_LOG.h / 2 - TRAINING_FOOT_RADIUS;
  const bottom = TRAINING_LOG.y + TRAINING_LOG.h / 2 + TRAINING_FOOT_RADIUS;
  return (start.y >= bottom && finish.y <= top) || (start.y <= top && finish.y >= bottom);
}

export function canExitTraining(skills: ReadonlySet<TrainingSkill>): boolean {
  return TRAINING_SKILLS.every(skill => skills.has(skill));
}
