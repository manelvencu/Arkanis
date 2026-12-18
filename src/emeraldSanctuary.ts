/** Scenic Temple of Tides floor plan. One shared map defines both visible
 * geometry and movement. Arrows are solved on the foreground board, not here. */
export const SANCTUARY_MAP = [
  '#######################',
  '#~~~~~~~~.....~~~~~~~~#',
  '#....llll..A..~~~~~~~~#',
  '#.C..~~~~.....~~~~~~~~#',
  '#....~~~~~~l~~~~~~~~~~#',
  '#....~~~~~~l~~~~......#',
  '#....hhhhhhhhhhh..B...#',
  '#....~~~~~~l~~~~......#',
  '#~~~~~~~~.......m.....#',
  '#~~~~~~~~W......m.....#',
  '#~~~~~~~~..S....~~~~~~#',
  '#~~~~~~~~..E....~~~~~~#',
  '#######################'
] as const;

export const SANCTUARY_TILE = 65;
export const SANCTUARY_ORIGIN = { x: 212.5, y: 145 } as const;
export type SanctuaryAction = 'A' | 'E';

export function sanctuaryCell(column: number, row: number): string {
  return SANCTUARY_MAP[row]?.[column] ?? '#';
}

export function sanctuaryPoint(column: number, row: number): { x: number; y: number } {
  return {
    x: SANCTUARY_ORIGIN.x + (column + 0.5) * SANCTUARY_TILE,
    y: SANCTUARY_ORIGIN.y + (row + 0.5) * SANCTUARY_TILE
  };
}

export function sanctuaryCellAt(x: number, y: number): { column: number; row: number } {
  return {
    column: Math.floor((x - SANCTUARY_ORIGIN.x) / SANCTUARY_TILE),
    row: Math.floor((y - SANCTUARY_ORIGIN.y) / SANCTUARY_TILE)
  };
}

export const SANCTUARY_POINTS = Object.fromEntries(
  (['S', 'A', 'E', 'W', 'B', 'C'] as const).map(mark => {
    const row = SANCTUARY_MAP.findIndex(line => line.includes(mark));
    const column = SANCTUARY_MAP[row].indexOf(mark);
    return [mark, { column, row, ...sanctuaryPoint(column, row) }];
  })
) as Record<SanctuaryAction | 'S' | 'W' | 'B' | 'C', { column: number; row: number; x: number; y: number }>;

export function isSanctuaryCellWalkable(column: number, row: number): boolean {
  const tile = sanctuaryCell(column, row);
  return tile !== '#' && tile !== '~';
}

export function isSanctuaryWalkable(x: number, y: number, footRadius = 9): boolean {
  return [[0, 0], [-footRadius, 0], [footRadius, 0], [0, -footRadius], [0, footRadius]].every(([dx, dy]) => {
    const { column, row } = sanctuaryCellAt(x + dx, y + dy);
    return isSanctuaryCellWalkable(column, row);
  });
}
