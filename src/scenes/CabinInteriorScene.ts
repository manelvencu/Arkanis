import { INTERIOR_WALK_SPEED, useGridControlledBody } from '../interiorWalking';
import { createMagicTouchButton, preloadMagicTouchControls, bindMagicTouchFeedback } from '../magicTouchControls';
import { raisedTouchY } from '../touchControlLayout';
import { createCoinBadge, preloadCoinIcon } from '../coinWalletHud';
import { TRAINING_CABIN_DOOR, shouldOpenTrainingCabinDoor } from '../trainingCabinDoor';
import { getCharacterAssets } from '../characterAssets';
import * as Phaser from 'phaser';
import type { CharacterId } from '../gameData';
import { getTrainingProgress, markTrainingChestRead } from '../trainingProgress';
import { TRAINING_CABIN_COLLISION_MAPS } from '../interiorCollisionMaps';
import {
  buildBlockedCellSet,
  moveOnInteriorGrid,
  type FootprintDefinition,
  type InteriorGridDefinition
} from '../interiorGridCollision';

export interface CabinInteriorData {
  characterId: CharacterId;
}

export interface CabinInteriorConfig {
  sceneKey: string;
  assetPrefix: string;
  chestId: string;
  chestMessage: string;
  returnX: number;
}

type Facing = 'down' | 'up' | 'side';
type TouchDirection = 'left' | 'right' | 'up' | 'down';

const ROOM_WIDTH = 960;
const ROOM_HEIGHT = 540;
const PLAYER_SIZE = 68;

const CABIN_ASSET_ROOT = './assets/environment/interiors/cabin/';
const DOOR_X = TRAINING_CABIN_DOOR.x;
const DOOR_ART = 'training-cabin-door-wood';
const DOOR_ART_FRAME = 'door-leaf';
const DOOR_CLOSED_ART_WIDTH = 130;
const DOOR_OPEN_ART_WIDTH = 21;
const DOOR_ART_HEIGHT = 121;
const DOOR_HALF_WIDTH = 72;
const EXIT_Y = 500;
const INTERIOR_GRID_COLUMNS = 30;
const INTERIOR_GRID_ROWS = 15;
const INTERIOR_CELL_WIDTH = ROOM_WIDTH / INTERIOR_GRID_COLUMNS;
const INTERIOR_CELL_HEIGHT = ROOM_HEIGHT / INTERIOR_GRID_ROWS;

// El grid se valida contra esta huella lógica de los pies, no contra todo el sprite.
// Esto hace que una celda marcada como bloqueada sea una frontera absoluta desde
// cualquier dirección, incluso en movimiento diagonal o manteniendo una tecla pulsada.
const PLAYER_FOOTPRINT: FootprintDefinition = {
  width: 30,
  height: 18,
  offsetY: 25
};

export abstract class CabinInteriorScene extends Phaser.Scene {
  private readonly cabinConfig: CabinInteriorConfig;
  private characterId: CharacterId = 'tiana';
  private player!: Phaser.Physics.Arcade.Sprite;
  private door!: Phaser.GameObjects.Image;
  private doorOpen = false;
  private chest!: Phaser.Physics.Arcade.Image;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private facing: Facing = 'up';
  private messageOpen = false;
  private chestOpened = false;
  private chestInRange = false;
  private exiting = false;
  private gridDefinition!: InteriorGridDefinition;
  private blockedCells: ReadonlySet<string> = new Set<string>();
  private touchDirections: Record<TouchDirection, boolean> = { left: false, right: false, up: false, down: false };

  protected constructor(config: CabinInteriorConfig) {
    super(config.sceneKey);
    this.cabinConfig = config;
  }

  init(data: CabinInteriorData): void {
    this.characterId = data.characterId ?? 'tiana';
    this.messageOpen = false;
    this.chestInRange = false;
    this.exiting = false;
    this.facing = 'up';
    this.touchDirections = { left: false, right: false, up: false, down: false };
    this.chestOpened = getTrainingProgress().readChestIds.includes(this.cabinConfig.chestId);

    this.gridDefinition = TRAINING_CABIN_COLLISION_MAPS[this.cabinConfig.sceneKey];
    if (!this.gridDefinition) {
      throw new Error(`Missing interior collision map for ${this.cabinConfig.sceneKey}`);
    }
    this.blockedCells = buildBlockedCellSet(this.gridDefinition);
  }

  preload(): void {
    preloadCoinIcon(this);
    preloadMagicTouchControls(this);
    const p = this.cabinConfig.assetPrefix;
    const background = this.cabinConfig.sceneKey === 'CabinTwoScene'
      ? 'cabin-interior-furnished-02.png'
      : 'cabin-interior-furnished-01.png';

    this.load.image(`${p}-interior`, `${CABIN_ASSET_ROOT}${background}`);
    if (!this.textures.exists(DOOR_ART)) this.load.image(DOOR_ART, `${CABIN_ASSET_ROOT}door-wood-01.png`);
    this.load.image(`${p}-chest-closed`, './assets/environment/chest-closed-01.png');
    this.load.image(`${p}-chest-open`, './assets/environment/chest-open-01.png');

    const assets = getCharacterAssets(this.characterId);
    Object.entries(assets).forEach(([key, path]) => this.load.image(`${p}-player-${this.characterId}-${key}`, path));
  }

  create(): void {
    const p = this.cabinConfig.assetPrefix;
    this.physics.world.setBounds(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
    this.cameras.main.setBounds(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
    this.cameras.main.setBackgroundColor('#17100c');
    this.cameras.main.setZoom(2);
    this.cameras.main.centerOn(ROOM_WIDTH / 2, ROOM_HEIGHT / 2);

    this.add.image(ROOM_WIDTH / 2, ROOM_HEIGHT / 2, `${p}-interior`)
      .setDisplaySize(ROOM_WIDTH, ROOM_HEIGHT)
      .setDepth(0);

    // The camera is a cutaway: the front wall already exists, so we add only
    // the original painted door. Its jamb-side hinge stays put as it opens.
    const doorTexture = this.textures.get(DOOR_ART);
    if (!doorTexture.has(DOOR_ART_FRAME)) doorTexture.add(DOOR_ART_FRAME, 0, 98, 30, 180, 253);
    this.door = this.add.image(DOOR_X - 65, TRAINING_CABIN_DOOR.thresholdY, DOOR_ART, DOOR_ART_FRAME)
      .setName('training-cabin-exit-door').setOrigin(0, 1).setDepth(16);
    this.createPlayerAnimations();
    this.createChest();

    this.player = this.physics.add.sprite(DOOR_X, 454, `${p}-player-${this.characterId}-up`);
    this.player.setDisplaySize(PLAYER_SIZE, PLAYER_SIZE).setDepth(30);
    this.doorOpen = shouldOpenTrainingCabinDoor(this.player.x, this.player.y, false);
    this.door.setDisplaySize(this.doorOpen ? DOOR_OPEN_ART_WIDTH : DOOR_CLOSED_ART_WIDTH, DOOR_ART_HEIGHT);
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setSize(30, 20).setOffset(19, 46);
    useGridControlledBody(body);
    body.setImmovable(false);

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.createTouchControls();
    const clearTouch = (): void => { this.touchDirections = {left:false,right:false,up:false,down:false}; };
    this.events.on(Phaser.Scenes.Events.SLEEP, clearTouch);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.SLEEP, clearTouch));
    createCoinBadge(this, ROOM_WIDTH - 60, 33, .55);
    this.cameras.main.fadeIn(220, 18, 12, 8);
  }

  update(_time: number, delta: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0);
    if (this.exiting || this.messageOpen) return;

    let x = 0;
    let y = 0;
    if (this.cursors.left.isDown || this.touchDirections.left) x -= 1;
    if (this.cursors.right.isDown || this.touchDirections.right) x += 1;
    if (this.cursors.up.isDown || this.touchDirections.up) y -= 1;
    if (this.cursors.down.isDown || this.touchDirections.down) y += 1;

    let moved = false;
    let movingDown = false;

    if (x !== 0 || y !== 0) {
      const movement = new Phaser.Math.Vector2(x, y).normalize();
      this.setFacingFromMovement(movement);
      movingDown = movement.y > 0;

      // Limitamos un frame excepcionalmente largo y dividimos el desplazamiento en
      // pasos de máximo 4 px dentro del motor de grid. Así no existe tunnelling:
      // no se puede saltar una celda bloqueada ni siquiera con lag o en diagonal.
      const safeDelta = Math.min(delta, 50);
      const distance = INTERIOR_WALK_SPEED * (safeDelta / 1000);
      const result = moveOnInteriorGrid(
        this.player.x,
        this.player.y,
        movement.x * distance,
        movement.y * distance,
        this.gridDefinition,
        this.blockedCells,
        PLAYER_FOOTPRINT
      );

      moved = Math.abs(result.movedX) > 0.001 || Math.abs(result.movedY) > 0.001;
      if (moved) {
        this.player.setPosition(result.x, result.y);
        body.updateFromGameObject();
        this.player.anims.play(`${this.cabinConfig.assetPrefix}-walk-${this.characterId}-${this.facing}`, true);
      } else {
        this.player.anims.stop();
        this.player.setTexture(`${this.cabinConfig.assetPrefix}-player-${this.characterId}-${this.facing === 'side' ? 'side' : this.facing}`);
      }
    } else {
      this.player.anims.stop();
      this.player.setTexture(`${this.cabinConfig.assetPrefix}-player-${this.characterId}-${this.facing === 'side' ? 'side' : this.facing}`);
    }

    this.updateDoor();
    this.checkChest();
    this.checkDoor(movingDown && moved);
  }

  private setFacingFromMovement(movement: Phaser.Math.Vector2): void {
    if (Math.abs(movement.x) > Math.abs(movement.y)) {
      this.facing = 'side';
      this.player.setFlipX(movement.x < 0);
    } else if (movement.y < 0) {
      this.facing = 'up';
      this.player.setFlipX(false);
    } else {
      this.facing = 'down';
      this.player.setFlipX(false);
    }
  }

  private createChest(): void {
    const p = this.cabinConfig.assetPrefix;
    const positions: Record<string, Phaser.Math.Vector2> = {
      CabinOneScene: new Phaser.Math.Vector2(
        (20 - 0.5) * INTERIOR_CELL_WIDTH,
        (5 - 0.5) * INTERIOR_CELL_HEIGHT
      ),
      // Entre F5C11 y F5C12, sobre la divisoria vertical.
      CabinTwoScene: new Phaser.Math.Vector2(
        11 * INTERIOR_CELL_WIDTH,
        (5 - 0.5) * INTERIOR_CELL_HEIGHT
      ),
      CabinThreeScene: new Phaser.Math.Vector2(650, 320)
    };
    const pos = positions[this.cabinConfig.sceneKey] ?? new Phaser.Math.Vector2(650, 320);

    this.chest = this.physics.add.staticImage(pos.x, pos.y, this.chestOpened ? `${p}-chest-open` : `${p}-chest-closed`)
      .setDisplaySize(70, 58)
      .setDepth(12);
    this.chest.refreshBody();
  }

  private checkChest(): void {
    const isNear = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.chest.x, this.chest.y) <= 78;
    if (!isNear) {
      this.chestInRange = false;
      return;
    }
    if (this.chestInRange || this.messageOpen) return;
    this.chestInRange = true;

    if (!this.chestOpened) {
      this.chestOpened = true;
      this.chest.setTexture(`${this.cabinConfig.assetPrefix}-chest-open`);
      markTrainingChestRead(this.cabinConfig.chestId);
    }
    this.showMessage(this.cabinConfig.chestMessage);
  }

  private showMessage(message: string): void {
    this.messageOpen = true;
    const view = this.cameras.main.worldView;
    const boxY = Math.min(view.centerY + 105, view.bottom - 92);
    const box = this.add.rectangle(view.centerX, boxY, 640, 142, 0x17100c, 0.96)
      .setStrokeStyle(4, 0xd6a84b, 1).setDepth(100).setInteractive({ useHandCursor: true });
    const text = this.add.text(view.centerX, boxY - 12, message, {
      fontFamily: 'Georgia, Times New Roman, serif', fontSize: '22px', color: '#fff0c7',
      align: 'center', wordWrap: { width: 590 }
    }).setOrigin(0.5).setDepth(101);
    const close = this.add.text(view.centerX, boxY + 46, 'Toca, ESPACIO o ENTER para continuar', {
      fontFamily: 'Arial', fontSize: '15px', color: '#d6a84b'
    }).setOrigin(0.5).setDepth(101);

    const dismiss = (): void => {
      if (!box.active) return;
      box.destroy(); text.destroy(); close.destroy();
      this.messageOpen = false;
    };
    box.once('pointerdown', dismiss);
    this.input.keyboard?.once('keydown-SPACE', dismiss);
    this.input.keyboard?.once('keydown-ENTER', dismiss);
  }

  private updateDoor(): void {
    const open = shouldOpenTrainingCabinDoor(this.player.x, this.player.y, this.doorOpen);
    if (open === this.doorOpen) return;
    this.doorOpen = open;
    this.tweens.killTweensOf(this.door);
    this.tweens.add({
      targets: this.door,
      scaleX: (open ? DOOR_OPEN_ART_WIDTH : DOOR_CLOSED_ART_WIDTH) / this.door.width,
      duration: open ? 185 : 245,
      ease: 'Sine.easeInOut'
    });
  }

  private checkDoor(movingDown: boolean): void {
    if (!movingDown) return;
    if (Math.abs(this.player.x - DOOR_X) > DOOR_HALF_WIDTH) return;
    if (this.player.y < EXIT_Y) return;
    this.exitCabin();
  }

  private exitCabin(): void {
    if (this.exiting) return;
    this.exiting = true;
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0);
    this.cameras.main.fadeOut(260, 20, 12, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      // Direct entries from the developer menu may not have a live camp to wake.
      if (!this.scene.isSleeping('TrainingScene')) {
        this.scene.start('TrainingScene', { characterId: this.characterId });
        return;
      }
      const training = this.scene.get('TrainingScene') as unknown as {
        returnFromCabin: (x: number) => void;
        cameras: Phaser.Cameras.Scene2D.CameraManager;
      };
      training.returnFromCabin(this.cabinConfig.returnX);
      this.scene.wake('TrainingScene');
      training.cameras.main.fadeIn(260, 18, 12, 8);
      this.scene.stop();
    });
  }

  private createPlayerAnimations(): void {
    const p = this.cabinConfig.assetPrefix;
    const make = (key: string, frames: string[], frameRate: number): void => {
      if (this.anims.exists(key)) this.anims.remove(key);
      this.anims.create({ key, frames: frames.map((textureKey) => ({ key: textureKey })), frameRate, repeat: -1 });
    };
    make(`${p}-walk-${this.characterId}-down`, [`${p}-player-${this.characterId}-down1`, `${p}-player-${this.characterId}-down2`], 6);
    make(`${p}-walk-${this.characterId}-up`, [`${p}-player-${this.characterId}-up1`, `${p}-player-${this.characterId}-up2`], 6);
    make(`${p}-walk-${this.characterId}-side`, [`${p}-player-${this.characterId}-side1`, `${p}-player-${this.characterId}-side`, `${p}-player-${this.characterId}-side2`, `${p}-player-${this.characterId}-side`], 8);
  }

  private createTouchControls(): void {
    const centerX = 112;
    const centerY = raisedTouchY(ROOM_HEIGHT - 108, ROOM_WIDTH);
    const spacing = 56;
    const createButton = (x: number, y: number, label: string, direction: TouchDirection): void => {
      const button = createMagicTouchButton(this, x, y, 68, direction).setDepth(200);
      bindMagicTouchFeedback(button, direction);
      const down = (): void => { this.touchDirections[direction] = true; };
      const up = (): void => { this.touchDirections[direction] = false; };
      button.on('pointerdown', down);
      button.on('pointerup', up);
      button.on('pointerout', up);
      button.on('pointerupoutside', up);
    };
    createButton(centerX - spacing, centerY, '◀', 'left');
    createButton(centerX + spacing, centerY, '▶', 'right');
    createButton(centerX, centerY - spacing, '▲', 'up');
    createButton(centerX, centerY + spacing, '▼', 'down');
  }
}
