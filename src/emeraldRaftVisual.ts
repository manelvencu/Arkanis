import * as Phaser from 'phaser';
import type { CharacterId } from './gameData';
import { getCharacterDisplayScale } from './characterAssets';

const BASE = './assets/world/emerald-voyage/raft';
const PREFIX = 'emerald-raft';
const STEP = Math.PI / 4;
const SQUASH = 0.62;
const HULL_LENGTH = 126;
const HULL_WIDTH = 74;
const HERO_SCALE = 63;
const CANVAS = 336;
const RES = 2;

const kit = {
  deck: BASE + '/deck.webp',
  mast: BASE + '/mast.webp',
  sail: BASE + '/sail.webp',
  folded: BASE + '/folded.webp',
  oar: './assets/world/emerald-shore/oar.webp',
} as const;

const heroPoses = ['side', 'southeast', 'down', 'northeast', 'up'] as const;
type HeroPose = typeof heroPoses[number];
const heroKey = (id: CharacterId, pose: HeroPose) => PREFIX + '-pilot-' + id + '-' + pose;
const kitKey = (piece: keyof typeof kit) => PREFIX + '-' + piece;

const orientations: readonly { pose: HeroPose; flip: boolean }[] = [
  { pose: 'side', flip: false },      // E
  { pose: 'southeast', flip: false }, // SE
  { pose: 'down', flip: false },      // S
  { pose: 'southeast', flip: true },  // SW
  { pose: 'side', flip: true },       // W
  { pose: 'northeast', flip: true },  // NW
  { pose: 'up', flip: false },        // N
  { pose: 'northeast', flip: false }, // NE
];

export const emeraldRaftHeadingIndex = (radians: number): number =>
  Number.isFinite(radians) ? ((Math.round(radians / STEP) % 8) + 8) % 8 : 0;

export function preloadEmeraldRaft(scene: Phaser.Scene, characterId: CharacterId): void {
  for (const [piece, path] of Object.entries(kit)) {
    const key = kitKey(piece as keyof typeof kit);
    if (!scene.textures.exists(key)) scene.load.image(key, path);
  }
  for (const pose of heroPoses) {
    const key = heroKey(characterId, pose);
    if (!scene.textures.exists(key)) scene.load.image(key, BASE + '/' + characterId + '-' + pose + '.webp');
  }
}

function project(index: number, x: number, y: number): [number, number] {
  const viewAngle = STEP * index;
  // Correct orthographic foreshortening while matching the heading the
  // player sees on screen, rather than flattening an already-rendered raft.
  const angle = Math.atan2(Math.sin(viewAngle) / SQUASH, Math.cos(viewAngle));
  const sin = Math.sin(angle), cos = Math.cos(angle);
  return [x * cos - y * sin, (x * sin + y * cos) * SQUASH];
}

function hullKey(scene: Phaser.Scene, index: number): string {
  const key = PREFIX + '-hull-view-' + index;
  if (scene.textures.exists(key)) return key;

  const deck = scene.textures.get(kitKey('deck')).getSourceImage() as HTMLImageElement;
  const texture = scene.textures.createCanvas(key, CANVAS, CANVAS);
  if (!texture) return kitKey('deck');
  const ctx = texture.getContext();
  ctx.imageSmoothingQuality = 'high';
  const [a, b] = project(index, 1, 0), [c, d] = project(index, 0, 1);
  // One approved four-log planform; orthographic view generated for every heading.
  // Shallow wood sidewall faces keep the deck from reading as a flat piece of paper.
  for (let layer = 6; layer >= 0; layer -= 1) {
    ctx.setTransform(a * RES, b * RES, c * RES, d * RES, CANVAS / 2, CANVAS / 2 + layer * RES);
    ctx.filter = layer ? 'brightness(' + (0.60 + (6 - layer) * 0.045) + ')' : 'none';
    ctx.drawImage(deck, -HULL_LENGTH / 2, -HULL_WIDTH / 2, HULL_LENGTH, HULL_WIDTH);
  }
  ctx.filter = 'none';
  ctx.resetTransform();
  texture.refresh();
  return key;
}

export type EmeraldRaftVisual = {
  readonly container: Phaser.GameObjects.Container;
  setPosition(x: number, y: number): void;
  render(headingRadians: number, moving: boolean, sailRaised: boolean, timeSeconds: number): void;
  setVisible(v: boolean): void;
  destroy(): void;
};

export function createEmeraldRaft(scene: Phaser.Scene, characterId: CharacterId, x: number, y: number): EmeraldRaftVisual {
  const views = Array.from({ length: 8 }, (_, index) => hullKey(scene, index));
  const wake = scene.add.graphics();
  const hull = scene.add.image(0, 0, views[0]).setScale(1 / RES);
  const shadow = scene.add.ellipse(0, 0, 23, 9, 0x412b16, 0.28);
  const mast = scene.add.image(0, 0, kitKey('mast')).setOrigin(0.5, 1).setDisplaySize(9, 72);
  const sail = scene.add.image(0, 0, kitKey('sail')).setOrigin(0, 1);
  const folded = scene.add.image(0, 0, kitKey('folded')).setDisplaySize(41, 12);
  const oar = scene.add.image(0, 0, kitKey('oar')).setDisplaySize(42, 17);
  const hero = scene.add.image(0, 0, heroKey(characterId, 'side')).setOrigin(0.5, 0.94);
  const rig = scene.add.container(0, 0, [hull, shadow, hero, oar, folded, sail, mast]);
  const container = scene.add.container(x, y, [wake, rig]);
  const heroSize = HERO_SCALE * getCharacterDisplayScale(characterId);
  let previousHeading = -1;
  let previousPose: HeroPose | undefined;

  function render(headingRadians: number, moving: boolean, sailRaised: boolean, timeSeconds: number): void {
    const angle = Number.isFinite(headingRadians) ? headingRadians : 0;
    const t = Number.isFinite(timeSeconds) ? timeSeconds : 0;
    const index = emeraldRaftHeadingIndex(angle);
    const heading = STEP * index;
    const phase = t * (moving ? 5 : 2.4);
    rig.setY(Math.sin(phase) * (moving ? 1.65 : 0.95));
    if (previousHeading !== index) {
      previousHeading = index;
      hull.setTexture(views[index]).setScale(1 / RES);
      const skin = orientations[index];
      if (previousPose !== skin.pose) {
        hero.setTexture(heroKey(characterId, skin.pose)).setDisplaySize(heroSize, heroSize);
        previousPose = skin.pose;
      }
      hero.setFlipX(skin.flip);
      const [hx, hy] = project(index, -19, 3);
      hero.setPosition(hx, hy).setDisplaySize(heroSize, heroSize);
      shadow.setPosition(hx, hy - 1);
      const [mx, my] = project(index, 22, -11);
      mast.setPosition(mx, my);
      folded.setPosition(mx + (mx < hx ? -9 : 9), my - 21);
      // Put mast and leaf canvas in front only when their feet are lower.
      // Foreground orientation never buries the entire avatar under the sail.
      if (my < hy) {
        rig.bringToTop(folded); rig.bringToTop(sail); rig.bringToTop(mast); rig.bringToTop(hero);
      } else {
        rig.bringToTop(hero); rig.bringToTop(folded); rig.bringToTop(sail); rig.bringToTop(mast);
      }
      rig.bringToTop(oar);
    }
    const sailOnLeft = mast.x < hero.x;
    // The triangular leaf remains upright; only the projected boom width
    // and a little wind shift change. In edge-on views no rubbery collapse.
    const sway = Math.sin(t * (moving ? 6.1 : 3.2));
    const sailWidth = 36 + Math.abs(Math.cos(heading + 0.83)) * 11;
    sail.setVisible(sailRaised)
      .setOrigin(sailOnLeft ? 1 : 0, 1)
      .setFlipX(sailOnLeft)
      .setPosition(mast.x + (sailOnLeft ? -1 : 1), mast.y - 27 + sway * 0.65)
      .setDisplaySize(sailWidth + sway * 2.5, 42 + sway * 0.8);
    folded.setVisible(!sailRaised);

    const [ox, oy] = project(index, -24, 21);
    const stroke = moving ? Math.sin(t * (sailRaised ? 3.4 : 7.2)) : Math.sin(t * 2) * 0.12;
    oar.setPosition(ox + stroke * 2.5, oy + stroke * 1.5)
      .setRotation(heading + Math.PI * 0.42 + stroke * 0.23);

    wake.clear();
    wake.fillStyle(0x00353e, 0.14);
    wake.fillEllipse(0, 3, 104, 49);
    if (!moving) return;
    const fwdX = Math.cos(angle), fwdY = Math.sin(angle);
    const rightX = -fwdY, rightY = fwdX;
    const speed = sailRaised ? 1.0 : 0.73;
    const drift = ((t * 42 * speed) % 13 + 13) % 13;
    for (let i = 0; i < 6; i += 1) {
      const along = (i * 13 + drift) * speed;
      const back = 39 + along;
      const reach = 9 + along * 0.23;
      const opacity = 0.45 * Math.max(0, 1 - along / 81);
      for (const side of [-1, 1]) {
        const ax = -fwdX * back + rightX * reach * side;
        const ay = -fwdY * back + rightY * reach * side + 4;
        wake.lineStyle(2.4, 0xc3ffed, opacity);
        wake.beginPath();
        wake.moveTo(ax, ay);
        wake.lineTo(ax - fwdX * 9 + rightX * 3 * side, ay - fwdY * 9 + rightY * 3 * side);
        wake.strokePath();
        if (i < 3) {
          wake.fillStyle(0xf0fffb, opacity * 0.67);
          wake.fillCircle(ax + rightX * 3 * side, ay + rightY * 3 * side, 1 + (2 - i) * 0.45);
        }
      }
    }
  }

  render(0, false, false, 0);
  return {
    container,
    setPosition: (px, py) => { container.setPosition(px, py); },
    render,
    setVisible: v => { container.setVisible(v); },
    destroy: () => { container.destroy(true); },
  };
}

