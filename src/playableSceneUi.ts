import { raisedTouchY } from './touchControlLayout';
import * as Phaser from 'phaser';
import { DEV_MODE } from './devMode';
import { bindCoinCounter, preloadCoinIcon } from './coinWalletHud';
import type { CharacterId } from './gameData';
import { getCollectedFragmentCount, getVillageProgress } from './villageProgress';
import { jewelHolderTexture, preloadJewelHolderAssets } from './jewelHolder';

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

export function preloadPlayableUiAssets(scene: Phaser.Scene): void {
  preloadJewelHolderAssets(scene);
  scene.load.image('playable-hudFrame', './assets/environment/hud-frame.png');
  ENERGY_LEVELS.forEach((level) => {
    scene.load.image(
      energyTextureKey(level),
      `./assets/ui/hud/energy/energy-bar-frame-${level}.png`
    );
  });
  preloadCoinIcon(scene);
  scene.load.image('playable-desertCarpet', './assets/ui/hud/desert-carpet-icon-01.png');
  scene.load.image('playable-menu', './assets/environment/menu-icon-01.png');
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
  const initialCarpetOwned =
    options.carpetOwned ??
    (scene.registry.get('arkanis.player.desertCarpetPurchased') === true);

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

  const carpetIcon = remember(
    scene.add.image(
      (LOGICAL_WIDTH - 235) * HD_SCALE,
      41 * HD_SCALE,
      'playable-desertCarpet'
    )
      .setDisplaySize(34.2 * HD_SCALE, 34.2 * HD_SCALE)
      .setScrollFactor(0)
      .setDepth(1004)
  );

  const setCarpetOwned = (owned: boolean): void => {
    carpetIcon.setVisible(owned);
  };
  setCarpetOwned(initialCarpetOwned);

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

  const statusText = remember(scene.add.text((LOGICAL_WIDTH / 2) * HD_SCALE, 44 * HD_SCALE, '', {
    fontFamily: 'Arial',
    fontSize: `${15 * HD_SCALE}px`,
    color: '#2a1808',
    fontStyle: 'bold',
    align: 'center'
  }).setOrigin(0.5).setScrollFactor(0).setDepth(1005));

  const menu = remember(scene.add.image((LOGICAL_WIDTH - 80) * HD_SCALE, 44 * HD_SCALE, 'playable-menu')
    .setDisplaySize(40 * HD_SCALE, 40 * HD_SCALE)
    .setScrollFactor(0)
    .setDepth(1005)
    .setInteractive({ useHandCursor: true }));

  menu.on('pointerover', () => menu.setDisplaySize(43 * HD_SCALE, 43 * HD_SCALE));
  menu.on('pointerout', () => menu.setDisplaySize(40 * HD_SCALE, 40 * HD_SCALE));
  menu.on('pointerdown', () => {
    if (!DEV_MODE) return;
    scene.scene.sleep();
    scene.scene.launch('DevMenuScene', {
      sourceSceneKey: scene.scene.key,
      characterId
    });
  });

  const jewelAvailable = () => getVillageProgress().fragmentHolderReceived || getCollectedFragmentCount() > 0;
  const jewelIcon = remember(scene.add.image(1774, 176, jewelHolderTexture())
    .setDisplaySize(64, 64).setScrollFactor(0).setDepth(1100)
    .setInteractive({ useHandCursor: true }));
  const jewelCount = remember(scene.add.text(1811, 176, '', {
    fontFamily: 'Georgia, serif', fontSize: '25px', color: '#ffde8a',
    backgroundColor: '#241a15', padding: { left: 7, right: 7, top: 4, bottom: 4 }
  }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(1101));
  const refreshJewel = () => {
    const visible = jewelAvailable();
    jewelIcon.setVisible(visible).setTexture(jewelHolderTexture()).setDisplaySize(64,64);
    jewelCount.setVisible(visible).setText(`${getCollectedFragmentCount()}/8`);
  };
  refreshJewel();
  const openJewel = () => {
    if (!jewelAvailable() || !scene.scene.isActive() || scene.scene.isActive('JewelInventoryScene')) return;
    scene.scene.launch('JewelInventoryScene', { sourceSceneKey: scene.scene.key });
    scene.scene.pause();
  };
  jewelIcon.on('pointerdown', openJewel);
  scene.input.keyboard?.on('keydown-J', openJewel);
  scene.events.on(Phaser.Scenes.Events.RESUME, refreshJewel);
  scene.events.on(Phaser.Scenes.Events.WAKE, refreshJewel);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.input.keyboard?.off('keydown-J', openJewel);
    scene.events.off(Phaser.Scenes.Events.RESUME, refreshJewel);
    scene.events.off(Phaser.Scenes.Events.WAKE, refreshJewel);
  });

  const directions: Array<{ direction: TouchDirection; label: string; x: number; y: number }> = [
    { direction: 'left', label: '◀', x: DPAD_CENTER_X - DPAD_SPACING, y: DPAD_CENTER_Y },
    { direction: 'right', label: '▶', x: DPAD_CENTER_X + DPAD_SPACING, y: DPAD_CENTER_Y },
    { direction: 'up', label: '▲', x: DPAD_CENTER_X, y: DPAD_CENTER_Y - DPAD_SPACING },
    { direction: 'down', label: '▼', x: DPAD_CENTER_X, y: DPAD_CENTER_Y + DPAD_SPACING }
  ];

  if (controlsEnabled) {
    directions.forEach(({ label, x, y }) => {
      remember(scene.add.circle(x, y, 50, 0x171421, 0.68)
        .setStrokeStyle(6, 0xf1d16a, 0.9)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH));
      remember(scene.add.text(x, y, label, {
        fontFamily: 'Arial',
        fontSize: '50px',
        color: '#fff1ad',
        fontStyle: 'bold'
      }).setOrigin(0.5).setScrollFactor(0).setDepth(UI_DEPTH + 1));
    });
  }

  const magicButton = controlsEnabled
    ? remember(scene.add.circle(MAGIC_X, MAGIC_Y, 68, 0x7a302d, 0.84)
      .setStrokeStyle(6, 0xf0a08c, 0.98)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH)
      .setInteractive({ useHandCursor: true }))
    : null;

  if (magicButton) {
    remember(scene.add.text(MAGIC_X, MAGIC_Y, '✦', {
      fontFamily: 'Arial',
      fontSize: '62px',
      color: '#ffe9df',
      fontStyle: 'bold'
    }).setOrigin(0.5).setScrollFactor(0).setDepth(UI_DEPTH + 1));

    magicButton.on('pointerdown', () => {
      shootRequested = true;
      magicButton.setFillStyle(0xa9473b, 0.96);
    });
    const restoreMagic = (): void => {
      magicButton.setFillStyle(0x7a302d, 0.84);
    };
    magicButton.on('pointerup', restoreMagic);
    magicButton.on('pointerout', restoreMagic);
    magicButton.on('pointerupoutside', restoreMagic);
  }

  let dpadPointerId: number | null = null;
  const clearDirections = (): void => {
    touchDirections.left = false;
    touchDirections.right = false;
    touchDirections.up = false;
    touchDirections.down = false;
  };
  const updateDirectionFromPointer = (pointer: Phaser.Input.Pointer): void => {
    const dx = pointer.x - DPAD_CENTER_X;
    const dy = pointer.y - DPAD_CENTER_Y;
    const deadZone = 36;
    clearDirections();
    if (Math.abs(dx) > deadZone) touchDirections[dx < 0 ? 'left' : 'right'] = true;
    if (Math.abs(dy) > deadZone) touchDirections[dy < 0 ? 'up' : 'down'] = true;
  };

  scene.input.addPointer(2);
  scene.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
    if (Phaser.Math.Distance.Between(pointer.x, pointer.y, DPAD_CENTER_X, DPAD_CENTER_Y) <= 200) {
      dpadPointerId = pointer.id;
      updateDirectionFromPointer(pointer);
    }
  });
  scene.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
    if (pointer.id !== dpadPointerId || !pointer.isDown) return;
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
    updateCarpetOwned: setCarpetOwned,
    updateStatus: (text: string) => statusText.setText(text),
    ignoreWorldObject: (object: Phaser.GameObjects.GameObject) => uiCamera.ignore(object),
    showOnUiCamera: (object: Phaser.GameObjects.GameObject) => {
      scene.cameras.main.ignore(object);
    }
  };
}
