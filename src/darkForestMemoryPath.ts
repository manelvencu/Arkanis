/** Pure board logic. Coordinates are column/row, from upper left. */
export type MemoryCell = readonly [column: number, row: number];
export type MemoryStage = 0 | 1 | 2 | 3;
export const MEMORY_COLUMNS = 13;
export const MEMORY_ROWS = 8;
export const MEMORY_TRIES = 3;
export const MEMORY_PREVIEW_MS = [4400, 4800, 5300, 5750] as const;
export const MEMORY_RETRY_MS = 3550;

export const MEMORY_ROUTES: readonly [readonly MemoryCell[], readonly MemoryCell[], readonly MemoryCell[], readonly MemoryCell[]] = [
  [[0,7],[1,7],[1,6],[1,5],[2,5],[3,5]],
  [[3,5],[4,5],[4,6],[4,7],[5,7],[6,7],[6,6],[6,5],[6,4]],
  [[6,4],[6,3],[6,2],[6,1],[7,1],[8,1],[8,2],[8,3],[8,4],[9,4],[9,5]],
  [[9,5],[9,6],[9,7],[10,7],[11,7],[12,7],[12,6],[12,5],[12,4],[11,4],[11,3],[11,2],[12,2],[12,1],[12,0]],
];

export const memoryStart = MEMORY_ROUTES[0][0];
export const memoryRefuges = MEMORY_ROUTES.slice(1).map(route => route[0]);
export const memoryAltar = MEMORY_ROUTES[3][MEMORY_ROUTES[3].length - 1];
export const memoryKey = ([x, y]: MemoryCell): string => x + ':' + y;
export type MemoryPathState = {
  stage: MemoryStage;
  cursor: number;
  furthest: number;
  tries: number;
  phase: 'preview' | 'crossing' | 'falling' | 'lost' | 'altar';
};
export type MemoryMove = { kind: 'ignored' } |
  { kind: 'step' | 'refuge' | 'altar' | 'fall' | 'lost'; cell: MemoryCell };

export const newMemoryPath = (): MemoryPathState =>
  ({ stage: 0, cursor: 0, furthest: 0, tries: MEMORY_TRIES, phase: 'preview' });
export const memoryPosition = (state: MemoryPathState): MemoryCell => MEMORY_ROUTES[state.stage][state.cursor];
export function beginMemoryCrossing(state: MemoryPathState): void {
  if (state.phase === 'preview') state.phase = 'crossing';
}
export function recoverMemoryFall(state: MemoryPathState): void {
  if (state.phase !== 'falling') return;
  state.cursor = state.furthest = 0;
  state.phase = 'preview';
}

export function moveMemoryPath(state: MemoryPathState, dx: number, dy: number): MemoryMove {
  if (state.phase !== 'crossing' || !Number.isInteger(dx) || !Number.isInteger(dy) || Math.abs(dx) + Math.abs(dy) !== 1)
    return { kind: 'ignored' };
  const [col, row] = memoryPosition(state);
  const cell: MemoryCell = [col + dx, row + dy];
  if (cell[0] < 0 || cell[0] >= MEMORY_COLUMNS || cell[1] < 0 || cell[1] >= MEMORY_ROWS)
    return { kind: 'ignored' };
  const path = MEMORY_ROUTES[state.stage];
  const wanted = memoryKey(cell);
  const next = path.findIndex(tile => memoryKey(tile) === wanted);
  // A correct safe slab can be revisited, but a later sequence cannot be reached by crossing its corner.
  if (next < 0 || Math.abs(next - state.cursor) !== 1) {
    state.tries--;
    state.phase = state.tries > 0 ? 'falling' : 'lost';
    return { kind: state.tries > 0 ? 'fall' : 'lost', cell };
  }
  state.cursor = next;
  state.furthest = Math.max(next, state.furthest);
  if (next < path.length - 1) return { kind: 'step', cell };
  if (state.stage < MEMORY_ROUTES.length - 1) {
    state.stage = (state.stage + 1) as MemoryStage;
    state.cursor = state.furthest = 0;
    state.phase = 'preview';
    return { kind: 'refuge', cell };
  }
  state.phase = 'altar';
  return { kind: 'altar', cell };
}
