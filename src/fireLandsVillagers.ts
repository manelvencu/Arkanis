import * as Phaser from 'phaser';
import {
  FIRE_LANDS_ART_SCALE, FIRE_VILLAGER_NODES, FIRE_VILLAGER_EDGES, isFireLandsWalkable,
  type FireVillagerNode
} from './fireLandsNavigation';

const FRAME_WIDTH = 112;
const FRAME_HEIGHT = 160;
const DESIGNS = [
  { id: 'elder', initial: 'a', height: 66, speed: 47 },
  { id: 'artisan', initial: 'b', height: 64, speed: 57 },
  { id: 'builder', initial: 'c', height: 72, speed: 52 },
  { id: 'explorer', initial: 'd', height: 56, speed: 72 }
] as const;

export interface FireVillager {
  sprite: Phaser.GameObjects.Sprite;
  speed: number;
  current: FireVillagerNode;
  previous: FireVillagerNode | null;
  next: FireVillagerNode | null;
  x: number;
  y: number;
  pause: number;
  strideTime: number;
}

const neighbors = new Map<FireVillagerNode, FireVillagerNode[]>();
for (const [a, b] of FIRE_VILLAGER_EDGES) {
  neighbors.set(a, [...(neighbors.get(a) ?? []), b]);
  neighbors.set(b, [...(neighbors.get(b) ?? []), a]);
}

const worldPoint = (node: FireVillagerNode) => {
  const [x, y] = FIRE_VILLAGER_NODES[node];
  return { x: x * FIRE_LANDS_ART_SCALE, y: y * FIRE_LANDS_ART_SCALE };
};

export function preloadFireVillagers(scene: Phaser.Scene): void {
  for (const { id } of DESIGNS) {
    scene.load.spritesheet(`fire-villager-${id}`, `./assets/world/fire-lands/villagers/${id}.webp`, {
      frameWidth: FRAME_WIDTH,
      frameHeight: FRAME_HEIGHT
    });
  }
}

export function createFireVillagers(scene: Phaser.Scene): FireVillager[] {
  return DESIGNS.map(({ id, initial, height, speed }, index) => {
    const { x, y } = worldPoint(initial);
    const sprite = scene.add.sprite(x, y, `fire-villager-${id}`, 0)
      .setOrigin(0.5, 1)
      .setDisplaySize(height * FRAME_WIDTH / FRAME_HEIGHT, height)
      .setDepth(y);
    return { sprite, speed, current: initial, previous: null, next: null, x, y,
      pause: 700 + index * 450, strideTime: 0 };
  });
}

// Independent ambient movement: no collision with the player, conversations,
// interactions, attacks or changes to the player's energy/coins.
export function updateFireVillagers(villagers: FireVillager[], delta: number): void {
  const ms = Math.min(delta, 50);
  for (const npc of villagers) {
    if (!npc.next) {
      npc.pause -= ms;
      if (npc.pause > 0) continue;
      // Reserve the next waypoint so two villagers do not stack at a pause.
      // A blocked neighbor can be retried after a short pause or another route.
      const all = (neighbors.get(npc.current) ?? []).filter(node =>
        !villagers.some(other => other !== npc && (other.current === node || other.next === node)));
      const forward = all.filter(n => n !== npc.previous);
      const choices = forward.length ? forward : all;
      if (choices.length === 0) { npc.pause = 350; continue; }
      npc.next = Phaser.Utils.Array.GetRandom(choices);
    }
    const target = worldPoint(npc.next!);
    const dx = target.x - npc.x, dy = target.y - npc.y;
    const distance = Math.hypot(dx, dy);
    const move = Math.min(distance, npc.speed * ms / 1000);
    if (distance < 0.1) {
      npc.previous = npc.current; npc.current = npc.next!;
      npc.next = null;
      npc.pause = Phaser.Math.Between(400, 1800);
      npc.sprite.setFrame(0).setFlipX(false).setPosition(npc.x, npc.y).setDepth(npc.y);
      continue;
    }
    const nextX = npc.x + dx / distance * move;
    const nextY = npc.y + dy / distance * move;
    // Defensive guard; every authored path segment is also tested offline.
    if (!isFireLandsWalkable(nextX, nextY)) continue;
    npc.x = nextX; npc.y = nextY;
    npc.strideTime += ms;
    const side = Math.abs(dx) >= Math.abs(dy);
    if (side) {
      npc.sprite.setFrame(Math.floor(npc.strideTime / 160) % 2 ? 3 : 1).setFlipX(dx < 0);
    } else {
      npc.sprite.setFrame(dy > 0 ? 0 : 2).setFlipX(false);
    }
    // A restrained footstep bob on vertical movement; the feet/depth authority
    // stays at the ground coordinates (npc.x, npc.y).
    const bob = Math.abs(Math.sin(npc.strideTime / 90)) * 1.5;
    npc.sprite.setPosition(npc.x, npc.y - bob).setDepth(npc.y);
  }
}
