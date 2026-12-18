/** Carved basalt tiles: each push is one cell, so diagonal inputs never wedge a block. */
export type WorkshopCell = readonly [column: number, row: number];
export interface WorkshopProgress {
  blocks: WorkshopCell[];
  unlocked: boolean;
  claimed: boolean;
}
export interface WorkshopLedger { tiles: number; workshop?: WorkshopProgress }

export const WORKSHOP_DOOR = { x: 1084, y: 852, rangeX: 12, rangeY: 10 };
export const WORKSHOP_COLUMNS = 11;
export const WORKSHOP_ROWS = 6;
export const WORKSHOP_START: WorkshopCell = [5, 5];
export const WORKSHOP_BLOCKS: readonly WorkshopCell[] = [[3, 3], [5, 2], [7, 3]];
export const WORKSHOP_PLATES: readonly WorkshopCell[] = [[2, 1], [6, 3], [8, 1]];
export const WORKSHOP_CHEST: WorkshopCell = [5, 0];
export const WORKSHOP_REWARD = 2;

export const sameWorkshopCell = (a: WorkshopCell, b: WorkshopCell): boolean =>
  a[0] === b[0] && a[1] === b[1];

export function newWorkshopProgress(): WorkshopProgress {
  return { blocks: [...WORKSHOP_BLOCKS], unlocked: false, claimed: false };
}

export function resetWorkshopBlocks(progress: WorkshopProgress): void {
  if (!progress.unlocked) progress.blocks = [...WORKSHOP_BLOCKS];
}

export function isWorkshopDoorApproach(x: number, y: number): boolean {
  return Math.abs(x - WORKSHOP_DOOR.x) <= WORKSHOP_DOOR.rangeX
    && Math.abs(y - WORKSHOP_DOOR.y) <= WORKSHOP_DOOR.rangeY;
}

export function activeWorkshopPlateCount(progress: WorkshopProgress): number {
  return WORKSHOP_PLATES.filter(plate => progress.blocks.some(block => sameWorkshopCell(plate, block))).length;
}

export function isWorkshopCellOpen([x, y]: WorkshopCell): boolean {
  return x >= 0 && x < WORKSHOP_COLUMNS && y >= 0 && y < WORKSHOP_ROWS
    && (y < WORKSHOP_ROWS-1 || (x >= 4 && x <= 6))
    && !(x === WORKSHOP_CHEST[0] && y === WORKSHOP_CHEST[1]);
}

export type WorkshopStep = { player: WorkshopCell; pushed: number; justUnlocked: boolean };
export function moveWorkshopPlayer(
  progress: WorkshopProgress, player: WorkshopCell, dx: number, dy: number
): WorkshopStep | undefined {
  if (!Number.isInteger(dx) || !Number.isInteger(dy) || Math.abs(dx) + Math.abs(dy) !== 1) return;
  const next: WorkshopCell = [player[0] + dx, player[1] + dy];
  if (!isWorkshopCellOpen(next)) return;
  const pushed = progress.blocks.findIndex(block => sameWorkshopCell(block, next));
  let justUnlocked = false;
  if (pushed >= 0) {
    // All three stones latch onto their plates once the lock opens.
    if (progress.unlocked) return;
    const dest: WorkshopCell = [next[0] + dx, next[1] + dy];
    if (!isWorkshopCellOpen(dest) || progress.blocks.some(block => sameWorkshopCell(block, dest))) return;
    progress.blocks[pushed] = dest;
    if (activeWorkshopPlateCount(progress) === WORKSHOP_PLATES.length) {
      progress.unlocked = true;
      justUnlocked = true;
    }
  }
  return { player: next, pushed, justUnlocked };
}

export function claimWorkshopReward(ledger: WorkshopLedger): boolean {
  if (!ledger.workshop?.unlocked || ledger.workshop.claimed) return false;
  ledger.workshop.claimed = true;
  ledger.tiles += WORKSHOP_REWARD;
  return true;
}
