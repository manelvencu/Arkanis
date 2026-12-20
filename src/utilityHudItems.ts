const root = './assets/';
const icons = 'ui/hud/utility/';
export const UTILITY_ART = {
  'frost-tile': [root+'world/fire-lands/adventure/frost-tile.webp', 'Loseta de escarcha'],
  forge: [root+icons+'forge.svg', 'Pulso de Fragua'],
  carpet: [root+'ui/hud/desert-carpet-icon-01.png', 'Alfombra'],
  hatchet: [root+'world/emerald-shore/hatchet.webp', 'Hacha'],
  machete: [root+'world/lost-island/machete.webp', 'Machete'],
  prism: [root+'world/lost-island/sun-disc.webp', 'Prisma solar'],
  'rod-stick': [root+icons+'rod-stick.svg', 'Vara'],
  'rod-line': [root+icons+'rod-line.svg', 'Sedal'],
  'rod-hook': [root+icons+'rod-hook.svg', 'Anzuelo'],
  rod: [root+icons+'rod.svg', 'Caña de pescar'],
  lamp: [root+'world/dark-forest/lamp.webp', 'Lámpara minera'],
  whip: [root+icons+'whip.svg', 'Látigo']
} as const;

export type UtilityItem = keyof typeof UTILITY_ART;
export type UtilityItems = Partial<Record<UtilityItem, number | boolean>>;
export const UTILITY_HUD_CAPACITY = 6;
export const utilityTexture = (id: UtilityItem) => 'hud-utility-' + id;

export function visibleUtilityItems(items: UtilityItems) {
  const result: { id: UtilityItem; count: number; label: string }[] = [];
  for (const id of Object.keys(UTILITY_ART) as UtilityItem[]) {
    const raw = items[id];
    const count = raw === true ? 1 : typeof raw === 'number' && Number.isSafeInteger(raw) ? raw : 0;
    if (count > 0) result.push({ id, count, label: count > 1 ? '×'+count : '' });
  }
  return result;
}

export const fireUtilityItems = (adventure: {tiles:number; forgePulseOwned?:boolean}): UtilityItems =>
  ({ 'frost-tile':adventure.tiles, forge:adventure.forgePulseOwned });
