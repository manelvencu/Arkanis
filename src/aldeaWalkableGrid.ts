export type AldeaGridCell = {
  c: number;
  f: number;
};

export type AldeaCellRange = {
  c1: number;
  f1: number;
  c2: number;
  f2: number;
};

export const ALDEA_GRID_SIZE = 32;
export const ALDEA_GRID_COLUMNS = 30;
export const ALDEA_GRID_ROWS = 22;
export const ALDEA_FOOT_OFFSET_Y = 20;

/** Red-roof cabins: shared painted sill, trigger, NPC door and return point. */
export const ALDEA_RED_CABINS = {
  wine: { x: 672, baseY: 580, returnY: 596, npcY: 582 },
  blessing: { x: 790, baseY: 396, returnY: 464, npcY: 410 }
} as const;
type AldeaRedCabin = keyof typeof ALDEA_RED_CABINS;
function movedDoorFootPoint(key: AldeaRedCabin, x: number, y: number): boolean {
  const door=ALDEA_RED_CABINS[key];
  const feet=y+ALDEA_FOOT_OFFSET_Y;
  return Math.abs(x-door.x)<=14 && feet>=door.baseY-5 && feet<=door.baseY+17;
}


function range(c1: number, f1: number, c2: number, f2: number): AldeaCellRange {
  return { c1, f1, c2, f2 };
}

function buildCellSet(ranges: AldeaCellRange[]): ReadonlySet<string> {
  const cells = new Set<string>();
  for (const item of ranges) {
    for (let f = item.f1; f <= item.f2; f += 1) {
      for (let c = item.c1; c <= item.c2; c += 1) cells.add(`${c}:${f}`);
    }
  }
  return cells;
}

/**
 * Celdas exactas que disparan entradas en La Aldea.
 * Regla estructural: TODA celda de entrada se añade también automáticamente
 * al conjunto jugable para que nunca pueda existir una puerta inaccesible.
 */
export const ALDEA_ENTRANCE_CELLS = {
  church: buildCellSet([range(18, 7, 19, 7)]),
  blessing: buildCellSet([range(25, 13, 26, 13)]),
  wine: buildCellSet([range(21, 18, 22, 19)]),
  coins: buildCellSet([range(7, 18, 7, 19)])
} as const;

export type AldeaEntranceKey = keyof typeof ALDEA_ENTRANCE_CELLS;

// Área jugable exterior de La Aldea.
// Regla: únicamente estas celdas pueden ser pisadas por el centro entre los pies.
// Todo lo demás queda fuera de la zona jugable.
const WALKABLE_RANGES: AldeaCellRange[] = [
  // Pasillo a cabaña superior.
  range(11, 6, 13, 6),
  range(11, 7, 13, 7),

  // Plaza.
  range(11, 8, 21, 10),
  range(11, 11, 15, 11),
  range(17, 11, 21, 11),
  range(11, 12, 21, 14),

  // Continuación inferior de la plaza hacia el camino inferior izquierdo.
  range(11, 15, 13, 19),

  // Acceso iglesia.
  range(18, 7, 19, 7),

  // Camino de tierra hacia la salida superior derecha.
  range(22, 8, 29, 9),
  range(27, 2, 27, 7),
  range(28, 2, 28, 9),
  range(29, 2, 30, 5),

  // Pasillo derecho y ramales hacia cabañas.
  range(22, 13, 26, 13),
  range(22, 14, 27, 14),
  range(25, 15, 27, 20),
  range(17, 21, 27, 22),
  range(22, 19, 22, 20),
  range(17, 15, 19, 20),

  // Pasillo lateral izquierdo.
  range(5, 13, 10, 13),
  range(5, 12, 10, 12),
  range(5, 11, 7, 11),
  range(6, 10, 6, 10),

  // Pasillo lateral inferior izquierdo.
  range(1, 20, 13, 22),
  range(4, 19, 6, 20),
  range(5, 18, 5, 19)
];

// Correcciones de la revisión visual. Estos bloques tienen prioridad sobre
// el trazado histórico: se pintan rojos y no admiten el punto entre los pies.
const BLOCKED_RANGES: AldeaCellRange[] = [
  range(2, 22, 13, 22),
  range(5, 21, 13, 21),
  range(4, 19, 4, 19),
  range(5, 18, 5, 18),
  range(13, 15, 13, 20),
  range(5, 12, 10, 12),
  range(5, 13, 10, 13),
  range(11, 6, 11, 6),
  range(11, 8, 11, 8),
  range(18, 15, 18, 18),
  range(19, 15, 19, 18),

  // Segunda revisión: bloques completos que pasan de verdes a rojos.
  range(17, 21, 27, 22),
  range(27, 14, 27, 20),
  range(21, 13, 24, 14),
  range(21, 8, 29, 9),
  range(27, 2, 30, 5),

  // Tercera revisión: bloquear accesos puntuales.
  range(11, 7, 11, 7),
  range(13, 6, 13, 6)
];

// Segunda revisión: celdas que pasan expresamente de rojo a verde.
const ADDED_WALKABLE_RANGES: AldeaCellRange[] = [
  range(29, 6, 30, 6),
  range(22, 7, 26, 7),
  range(22, 11, 23, 12),
  range(8, 11, 10, 11),
  range(20, 20, 24, 20),
  range(8, 19, 10, 19),

  // Tercera revisión: accesos permitidos (prevalecen sobre bloqueos previos).
  range(21, 7, 21, 8),
  range(30, 5, 30, 5)
];

const walkableCells = new Set(buildCellSet(WALKABLE_RANGES));
for (const key of ['church','coins'] as const) {
  ALDEA_ENTRANCE_CELLS[key].forEach(cell => walkableCells.add(cell));
}
buildCellSet(BLOCKED_RANGES).forEach((cell) => walkableCells.delete(cell));
buildCellSet(ADDED_WALKABLE_RANGES).forEach((cell) => walkableCells.add(cell));

export const ALDEA_WALKABLE_CELLS: ReadonlySet<string> = walkableCells;

export function getAldeaFootCell(spriteX: number, spriteY: number): AldeaGridCell | null {
  const footX = spriteX;
  const footY = spriteY + ALDEA_FOOT_OFFSET_Y;
  const worldWidth = ALDEA_GRID_COLUMNS * ALDEA_GRID_SIZE;
  const worldHeight = ALDEA_GRID_ROWS * ALDEA_GRID_SIZE;

  if (footX < 0 || footX >= worldWidth || footY < 0 || footY >= worldHeight) return null;

  return {
    c: Math.floor(footX / ALDEA_GRID_SIZE) + 1,
    f: Math.floor(footY / ALDEA_GRID_SIZE) + 1
  };
}

export function isAldeaWalkableFootPoint(spriteX: number, spriteY: number): boolean {
  if (movedDoorFootPoint('wine',spriteX,spriteY) || movedDoorFootPoint('blessing',spriteX,spriteY)) return true;
  const cell = getAldeaFootCell(spriteX, spriteY);
  return cell ? ALDEA_WALKABLE_CELLS.has(`${cell.c}:${cell.f}`) : false;
}

export function isAldeaEntranceCell(
  entrance: AldeaEntranceKey,
  spriteX: number,
  spriteY: number
): boolean {
  if (entrance==='wine'||entrance==='blessing')return movedDoorFootPoint(entrance,spriteX,spriteY);
  const cell = getAldeaFootCell(spriteX, spriteY);
  return cell ? ALDEA_ENTRANCE_CELLS[entrance].has(`${cell.c}:${cell.f}`) : false;
}
