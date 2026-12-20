import type * as Phaser from 'phaser';
import { FIRE_LANDS_ART_SCALE, isFireLandsWalkable } from './fireLandsNavigation';
import { createGuardianState, stepGuardian, OBSIDIAN_GUARDIAN_STATIONS, type GuardianPoint, type GuardianState, type GuardianStation } from './fireLandsGuardianBehavior';

const GUARDIAN_ART = 'fire-obsidian-guardian';
const FRAME_WIDTH = 136;
const FRAME_HEIGHT = 160;
const HEIGHT = 82;
const SCALE = FIRE_LANDS_ART_SCALE;
export const OBSIDIAN_GUARDIAN_DAMAGE = 15;

export interface FireGuardian {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  state: GuardianState;
}

export function preloadFireGuardian(scene: Phaser.Scene): void {
  scene.load.spritesheet(GUARDIAN_ART, './assets/world/fire-lands/guardian/obsidian-guardian.webp', {
    frameWidth: FRAME_WIDTH,
    frameHeight: FRAME_HEIGHT
  });
}

function createFireGuardian(scene: Phaser.Scene, station: GuardianStation): FireGuardian {
  const state = createGuardianState(station);
  const x = state.x * SCALE;
  const y = state.y * SCALE;
  return {
    state,
    shadow: scene.add.ellipse(x, y, 44, 13, 0x190e16, 0.58).setDepth(y - 1),
    sprite: scene.add.sprite(x, y, GUARDIAN_ART, 0).setOrigin(0.5, 0.965)
      .setDisplaySize(HEIGHT * FRAME_WIDTH / FRAME_HEIGHT, HEIGHT).setDepth(y)
  };
}

function resetFireGuardian(guardian: FireGuardian): void {
  Object.assign(guardian.state, createGuardianState(guardian.state.station));
  const { x, y } = guardian.state;
  guardian.shadow.setPosition(x * SCALE, y * SCALE).setDepth(y * SCALE - 1);
  guardian.sprite.setPosition(x * SCALE, y * SCALE).setDepth(y * SCALE)
    .setFrame(0).setFlipX(false).clearTint();
}

function updateFireGuardian(
  guardian: FireGuardian, player: GuardianPoint, delta: number, onHit: () => void,
  isHazard: (point: GuardianPoint) => boolean, targetIsSafe = false
): void {
  const hit = stepGuardian(guardian.state, player, delta, point =>
    !isHazard(point) && isFireLandsWalkable(point.x * SCALE, point.y * SCALE), targetIsSafe);
  const { x, y, moving, stride, direction, flipX, mode } = guardian.state;
  const phase = moving ? [1, 0, 2, 0][Math.floor(stride / (mode === 'chase' ? 96 : 139)) % 4] : 0;
  const frame = (direction === 'back' ? 3 : 0) + phase;
  guardian.shadow.setPosition(x * SCALE, y * SCALE).setDepth(y * SCALE - 1);
  guardian.sprite.setPosition(x * SCALE, y * SCALE).setDepth(y * SCALE)
    .setFrame(frame).setFlipX(flipX);
  if (guardian.state.repelRemaining > 0) guardian.sprite.setTint(0xffaf63);
  else if (mode === 'chase') guardian.sprite.setTint(0xffdfcd);
  else guardian.sprite.clearTint();
  if (hit) onHit();
}

export function createFireGuardians(scene: Phaser.Scene): FireGuardian[] {
  return OBSIDIAN_GUARDIAN_STATIONS.map(station => createFireGuardian(scene, station));
}

export function resetFireGuardians(guardians: readonly FireGuardian[]): void {
  guardians.forEach(resetFireGuardian);
}

export function updateFireGuardians(
  guardians: readonly FireGuardian[], player: GuardianPoint, delta: number, onHit: () => void,
  isHazard: (point: GuardianPoint) => boolean, targetIsSafe = false
): void {
  // Stations are disjoint. Defend against stacked hits even if future stations overlap.
  let hit = false;
  guardians.forEach(guardian => updateFireGuardian(guardian, player, delta, () => { hit = true; }, isHazard, targetIsSafe));
  if (hit) onHit();
}
