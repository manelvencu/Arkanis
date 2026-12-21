import { createMagicTouchButton, preloadMagicTouchControls, setMagicTouchState, bindMagicTouchFeedback } from './magicTouchControls';
import { raisedTouchY } from './touchControlLayout';
import { onTouchControlsHidden, touchControlsVisible } from './touchControlVisibility';
import * as Phaser from 'phaser';
import { bindCoinCounter, preloadCoinIcon } from './coinWalletHud';
import { createAdventureLivesBadge, preloadAdventureHeart } from './adventureLifeArt';
import type { CharacterId } from './gameData';
import { getCollectedFragmentCount, getVillageProgress } from './villageProgress';
import { createUtilityItemStrip, preloadUtilityIcons } from './utilityItemStrip';
import type { UtilityItem, UtilityItems } from './utilityHudItems';

const HD_SCALE = 2;
const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;
const PHYSICAL_WIDTH = LOGICAL_WIDTH * HD_SCALE;
const PHYSICAL_HEIGHT = LOGICAL_HEIGHT * HD_SCALE;
const ENERGY_CENTER_X = 150 * HD_SCALE;
const ENERGY_CENTER_Y = 90 * HD_SCALE;
const ENERGY_MAX_WIDTH = 300 * HD_SCALE;
const ENERGY_MAX_HEIGHT = 74 * HD_SCALE;
const DPAD_CENTER_X = 112 * HD_SCALE;
const DPAD_CENTER_Y = raisedTouchY((LOGICAL_HEIGHT - 108) * HD_SCALE);
const DPAD_SPACING = 56 * HD_SCALE;
const MAGIC_X = (LOGICAL_WIDTH - 105) * HD_SCALE;
const MAGIC_Y = raisedTouchY((LOGICAL_HEIGHT - 105) * HD_SCALE);
const UI_DEPTH = 1200;
const ENERGY_LEVELS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;

type TouchDirection = 'left' | 'right' | 'up' | 'down';

export interface PlayableUiController {
  touchDirections: Record<TouchDirection, boolean>;
  consumeShootRequest: () => boolean;
  updateEnergy: (energy: number) => void;
  pulseCoins: () => void;
  updateCarpetOwned: (owned: boolean) => void;
  updateUtilityItems: (items: UtilityItems) => void;
  utilityItemCenter: (id: UtilityItem) => { x:number; y:number } | undefined;
  pulseUtilityItem: (id: UtilityItem) => void;
  updateStatus: (text: string) => void;
  ignoreWorldObject: (object: Phaser.GameObjects.GameObject) => void;
  showOnUiCamera: (object: Phaser.GameObjects.GameObject) => void;
}

export interface PlayableUiOptions {
  controlsEnabled?: boolean;
  carpetOwned?: boolean;
}

function energyTextureKey(level: number): string {
  return `playable-energy-${level}`;
}

function energyLevelFor(value: number): number {
  const clamped = Phaser.Math.Clamp(value, 0, 100);
  return Phaser.Math.Clamp(Math.round(clamped / 10) * 10, 0, 100);
}

function fitEnergySprite(image: Phaser.GameObjects.Image): void {
  const source = image.texture.getSourceImage() as { width: number; height: number };
  const scale = Math.min(ENERGY_MAX_WIDTH / source.width, ENERGY_MAX_HEIGHT / source.height);
  image.setDisplaySize(source.width * scale, source.height * scale);
}

export function preloadPlayableUiAssets(scene: Phaser.Scene, maritime = false): void {
  preloadMagicTouchControls(scene, maritime);
  scene.load.image('playable-hudFrame', './assets/environment/hud-frame.png');
  ENERGY_LEVELS.forEach((level) => {
    scene.load.image(
      energyTextureKey(level),
      `./assets/ui/hud/energy/energy-bar-frame-${level}.png`
    );
  });
  preloadCoinIcon(scene);
  preloadAdventureHeart(scene);
  preloadUtilityIcons(scene);
  scene.load.image('playable-magicRayGold', './assets/effects/magic-ray-gold-01.png');
}

export function createPlayableUi(
  scene: Phaser.Scene,
  characterId: CharacterId,
  characterName: string,
  initialEnergy = 100,
  options: PlayableUiOptions = {}
): PlayableUiController {
  const touchDirections: Record<TouchDirection, boolean> = {
    left: false,
    right: false,
    up: false,
    down: false
  };
  let shootRequested = false;
  const controlsEnabled = options.controlsEnabled ?? true;
  let carpetOwned = options.carpetOwned ?? false;
  let utilityItems: UtilityItems = {};

  const uiObjects: Phaser.GameObjects.GameObject[] = [];
  const remember = <T extends Phaser.GameObjects.GameObject>(object: T): T => {
    uiObjects.push(object);
    return object;
  };

  remember(scene.add.image(PHYSICAL_WIDTH / 2, 45 * HD_SCALE, 'playable-hudFrame')
    .setDisplaySize((LOGICAL_WIDTH - 20) * HD_SCALE, 82 * HD_SCALE)
    .setScrollFactor(0)
    .setDepth(1000));

  remember(scene.add.text(185 * HD_SCALE, 44 * HD_SCALE, characterName, {
    fontFamily: 'Georgia, Times New Roman, serif',
    fontSize: `${19 * HD_SCALE}px`,
    color: '#2a1808',
    fontStyle: 'bold',
    stroke: '#f4e0a8',
    strokeThickness: 2 * HD_SCALE
  }).setOrigin(0.5).setScrollFactor(0).setDepth(1005));

  const initialLevel = energyLevelFor(initialEnergy);
  const energyImage = remember(scene.add.image(
    ENERGY_CENTER_X,
    ENERGY_CENTER_Y,
    energyTextureKey(initialLevel)
  )
    .setOrigin(0.5)
    .setScrollFactor(0)
    .setDepth(1004));
  fitEnergySprite(energyImage);

  const strip = createUtilityItemStrip(scene, PHYSICAL_WIDTH);
  remember(strip.group);
  const syncItems = () => strip.render({ ...utilityItems, carpet: carpetOwned });
  syncItems();

  const coinImage = remember(scene.add.image((LOGICAL_WIDTH - 190) * HD_SCALE, 41 * HD_SCALE, 'playable-coin')
    .setDisplaySize(25 * HD_SCALE, 25 * HD_SCALE)
    .setScrollFactor(0)
    .setDepth(1004));
  const coinCounter = remember(scene.add.text((LOGICAL_WIDTH - 165) * HD_SCALE, 41 * HD_SCALE, '', {
    fontFamily: 'Arial',
    fontSize: `${20 * HD_SCALE}px`,
    color: '#2a1808',
    fontStyle: 'bold'
  }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(1005));

  bindCoinCounter(coinCounter);
  remember(createAdventureLivesBadge(scene, PHYSICAL_WIDTH - 193, 82, 1, true));

  const statusText = remember(scene.add.text((LOGICAL_WIDTH / 2) * HD_SCALE, 44 * HD_SCALE, '', {
    fontFamily: 'Arial',
    fontSize: `${15 * HD_SCALE}px`,
    color: '#2a1808',
    fontStyle: 'bold',
    align: 'center'
  }).setOrigin(0.5).setScrollFactor(0).setDepth(1005));

  const jewelAvailable = () => getVillageProgress().fragmentHolderReceived || getCollectedFragmentCount() > 0;
  // The holder is an on-demand panel, not a permanent HUD badge. A generous
  // hit area over the existing world title keeps it available on tablets.
  const titleTarget = remember(scene.add.zone(PHYSICAL_WIDTH / 2, 44 * HD_SCALE, 540, 92)
    .setScrollFactor(0).setDepth(1006));
  const openJewel = () => {
    if (!jewelAvailable() || !scene.scene.isActive() || scene.scene.isActive('JewelInventoryScene')) return;
    scene.scene.launch('JewelInventoryScene', { sourceSceneKey: scene.scene.key });
    scene.scene.pause();
  };
  const syncTitleTarget = () => {
    if (jewelAvailable()) titleTarget.setInteractive({ useHandCursor: true });
    else titleTarget.disableInteractive();
  };
  syncTitleTarget();
  titleTarget.on('pointerup', openJewel);
  scene.input.keyboard?.on('keydown-J', openJewel);
  scene.events.on(Phaser.Scenes.Events.RESUME, syncTitleTarget);
  scene.events.on(Phaser.Scenes.Events.WAKE, syncTitleTarget);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.input.keyboard?.off('keydown-J', openJewel);
    scene.events.off(Phaser.Scenes.Events.RESUME, syncTitleTarget);
    scene.events.off(Phaser.Scenes.Events.WAKE, syncTitleTarget);
  });

  const directions: Array<{ direction: TouchDirection; label: string; x: number; y: number }> = [
    { direction: 'left', label: '◀', x: DPAD_CENTER_X - DPAD_SPACING, y: DPAD_CENTER_Y },
    { direction: 'right', label: '▶', x: DPAD_CENTER_X + DPAD_SPACING, y: DPAD_CENTER_Y },
    { direction: 'up', label: '▲', x: DPAD_CENTER_X, y: DPAD_CENTER_Y - DPAD_SPACING },
    { direction: 'down', label: '▼', x: DPAD_CENTER_X, y: DPAD_CENTER_Y + DPAD_SPACING }
  ];

  const directionButtons = new Map<TouchDirection, Phaser.GameObjects.Image>();
  if (controlsEnabled) {
    directions.forEach(({ direction, x, y }) => {
      const button = remember(createMagicTouchButton(scene, x, y, 100, direction, false)
        .setScrollFactor(0).setDepth(UI_DEPTH));
      directionButtons.set(direction, button);
    });
  }

  const magicButton = controlsEnabled
    ? remember(createMagicTouchButton(scene, MAGIC_X, MAGIC_Y, 136, 'action')
      .setScrollFactor(0).setDepth(UI_DEPTH))
    : null;

  if (magicButton) {
    bindMagicTouchFeedback(magicButton, 'action');
    magicButton.on('pointerdown', () => { shootRequested = true; });
  }

  let dpadPointerId: number | null = null;
  const clearDirections = (): void => {
    touchDirections.left = false;
    touchDirections.right = false;
    touchDirections.up = false;
    touchDirections.down = false;
    directionButtons.forEach((button, direction) => setMagicTouchState(button, direction, false));
  };
  const updateDirectionFromPointer = (pointer: Phaser.Input.Pointer): void => {
    const dx = pointer.x - DPAD_CENTER_X;
    const dy = pointer.y - DPAD_CENTER_Y;
    const deadZone = 36;
    clearDirections();
    if (Math.abs(dx) > deadZone) touchDirections[dx < 0 ? 'left' : 'right'] = true;
    if (Math.abs(dy) > deadZone) touchDirections[dy < 0 ? 'up' : 'down'] = true;
    directionButtons.forEach((button, direction) => setMagicTouchState(button, direction, touchDirections[direction]));
  };

  scene.input.addPointer(2);
  scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
    if (controlsEnabled && touchControlsVisible() && Phaser.Math.Distance.Between(pointer.x, pointer.y, DPAD_CENTER_X, DPAD_CENTER_Y) <= 200) {
      dpadPointerId = pointer.id;
      updateDirectionFromPointer(pointer);
    }
  });
  scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
    if (!touchControlsVisible() || pointer.id !== dpadPointerId || !pointer.isDown) return;
    updateDirectionFromPointer(pointer);
  });
  const releaseDpad = (pointer: Phaser.Input.Pointer): void => {
    if (pointer.id !== dpadPointerId) return;
    dpadPointerId = null;
    clearDirections();
  };
  scene.input.on('pointerup', releaseDpad);
  scene.input.on('pointerupoutside', releaseDpad);
  scene.input.on('gameout', clearDirections);
  const clearOnSleep = (): void => { dpadPointerId = null; clearDirections(); shootRequested = false; };
  onTouchControlsHidden(scene, clearOnSleep);
  scene.events.on(Phaser.Scenes.Events.SLEEP, clearOnSleep);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.SLEEP, clearOnSleep));

  const worldObjects = scene.children.list.filter((child) => !uiObjects.includes(child));
  const uiCamera = scene.cameras.add(0, 0, PHYSICAL_WIDTH, PHYSICAL_HEIGHT, false, `${scene.scene.key}UICamera`);
  uiCamera.setZoom(1).setScroll(0, 0).setRoundPixels(false);
  scene.cameras.main.ignore(uiObjects);
  uiCamera.ignore(worldObjects);

  let currentEnergyLevel = initialLevel;
  const updateEnergy = (energy: number): void => {
    const nextLevel = energyLevelFor(energy);
    if (nextLevel === currentEnergyLevel) return;
    currentEnergyLevel = nextLevel;
    energyImage.setTexture(energyTextureKey(nextLevel));
    fitEnergySprite(energyImage);
  };

  return {
    touchDirections,
    consumeShootRequest: () => {
      const requested = shootRequested;
      shootRequested = false;
      return requested;
    },
    updateEnergy,
    pulseCoins: () => {
      scene.tweens.killTweensOf([coinImage, coinCounter]);
      coinImage.setPosition((LOGICAL_WIDTH - 190) * HD_SCALE, 41 * HD_SCALE);
      coinCounter.setPosition((LOGICAL_WIDTH - 165) * HD_SCALE, 41 * HD_SCALE);

      scene.tweens.add({
        targets: [coinImage, coinCounter],
        x: '+=8',
        duration: 55,
        yoyo: true,
        repeat: 3,
        ease: 'Sine.easeInOut'
      });
    },
    updateCarpetOwned: owned => { carpetOwned=owned;syncItems(); },
    updateUtilityItems: items => { utilityItems=items;syncItems(); },
    utilityItemCenter: strip.pointFor,
    pulseUtilityItem: strip.pulse,
    updateStatus: (text: string) => statusText.setText(text),
    ignoreWorldObject: (object: Phaser.GameObjects.GameObject) => uiCamera.ignore(object),
    showOnUiCamera: (object: Phaser.GameObjects.GameObject) => {
      scene.cameras.main.ignore(object);
    }
  };
}
