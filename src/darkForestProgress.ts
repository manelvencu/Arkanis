import { getVillageProgress } from './villageProgress.ts';
import type { VillageProgress } from './villageProgress.ts';

export const FOREST_FOODS = ['duende', 'balanza', 'melodia', 'parejas'] as const;
export type ForestFood = typeof FOREST_FOODS[number];
export const FOREST_FOOD_NAMES: Record<ForestFood, string> = {
  duende: 'Higos dorados', balanza: 'Raíz de miel', melodia: 'Bayas de luna', parejas: 'Nueces negras'
};

export interface DarkForestProgress {
  foods: Set<ForestFood>;
  whip: boolean;
  torchUntil: number;
  activeMs: number;
  collected: Set<string>;
}

const runs = new WeakMap<VillageProgress, DarkForestProgress>();

export function getDarkForestProgress(): DarkForestProgress {
  const run = getVillageProgress();
  let forest = runs.get(run);
  if (!forest) {
    forest = {foods: new Set(), whip: false, torchUntil: 0, activeMs: 0, collected: new Set()};
    runs.set(run, forest);
  }
  return forest;
}

export function claimForestFood(food: ForestFood): boolean {
  const { foods } = getDarkForestProgress();
  if (!FOREST_FOODS.includes(food) || foods.has(food)) return false;
  foods.add(food);
  return true;
}

export function guardianCanOpenCave(forest = getDarkForestProgress()): boolean {
  return FOREST_FOODS.every(food => forest.foods.has(food));
}
