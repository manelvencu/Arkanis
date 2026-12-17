import * as Phaser from 'phaser';
import { characters, type CharacterId } from '../gameData';
import { getVillageProgress, setVillageEnergy } from '../villageProgress';
import { isFireLandsWalkable, FIRE_LANDS_HOUSES, FIRE_LANDS_ART_SCALE, FIRE_LANDS_PROP_TYPES, FIRE_LANDS_PROPS } from '../fireLandsNavigation';
import { createFireVillagers, preloadFireVillagers, updateFireVillagers, type FireVillager } from '../fireLandsVillagers';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';

interface FireLandsSceneData {
  characterId?: CharacterId;
}

type Facing = 'down' | 'up' | 'side';

const GRID_SIZE = 32;
const WORLD_COLUMNS = 128;
const WORLD_ROWS = 96;
const WORLD_WIDTH = WORLD_COLUMNS * GRID_SIZE;
const WORLD_HEIGHT = WORLD_ROWS * GRID_SIZE;
const BACKGROUND_TEXTURE_KEY = 'fire-lands-world-bg';

const PLAYER_SIZE = 64;
const PLAYER_SPEED = 180;
const PLAYER_START_CELL = { column: 2, row: 68 } as const;
const PLAYER_START = {
  x: (PLAYER_START_CELL.column - 0.5) * GRID_SIZE,
  y: (PLAYER_START_CELL.row - 0.5) * GRID_SIZE - 20
} as const;


// Amarillo = transitable con daño. Las tres casillas originales restan 20
// puntos; las nuevas restan 10 puntos (10 % de la energía máxima de 100).
const FIRE_DAMAGE_10_PERCENT_CELLS: Set<string> = new Set([
  '36:65',
  '36:64',
  '37:64'
]);
for (let row = 58; row <= 59; row += 1) {
  for (let column = 26; column <= 29; column += 1) {
    FIRE_DAMAGE_10_PERCENT_CELLS.add(`${column}:${row}`);
  }
}
const FIRE_DAMAGE_CELLS: ReadonlySet<string> = new Set([
  '21:84',
  '36:66',
  '53:66',
  ...FIRE_DAMAGE_10_PERCENT_CELLS
]);
const FIRE_DAMAGE_AMOUNT = 20;
const FIRE_DAMAGE_10_PERCENT_AMOUNT = 10;
const FIRE_DAMAGE_COOLDOWN_MS = 1200;
const FOOT_OFFSET_Y = 20;

const CHARACTER_ASSETS = {
  tiana: {
    down: './assets/characters/tiana/walk-down/tiana-idle-down.png',
    down1: './assets/characters/tiana/walk-down/tiana-walk-down-01.png',
    down2: './assets/characters/tiana/walk-down/tiana-walk-down-02.png',
    side: './assets/characters/tiana/walk-right/tiana-idle-right.png',
    side1: './assets/characters/tiana/walk-right/tiana-walk-right-01.png',
    side2: './assets/characters/tiana/walk-right/tiana-walk-right-02.png',
    up: './assets/characters/tiana/walk-up/tiana-idle-up.png',
    up1: './assets/characters/tiana/walk-up/tiana-walk-up-01.png',
    up2: './assets/characters/tiana/walk-up/tiana-walk-up-02.png'
  },
  lupe: {
    down: './assets/characters/lupe/walk-down/lupe-idle-down.png',
    down1: './assets/characters/lupe/walk-down/lupe-walk-down-01.png',
    down2: './assets/characters/lupe/walk-down/lupe-walk-down-02.png',
    side: './assets/characters/lupe/walk-right/lupe-idle-right.png',
    side1: './assets/characters/lupe/walk-right/lupe-walk-right-01.png',
    side2: './assets/characters/lupe/walk-right/lupe-walk-right-02.png',
    up: './assets/characters/lupe/walk-up/lupe-idle-up.png',
    up1: './assets/characters/lupe/walk-up/lupe-walk-up-01.png',
    up2: './assets/characters/lupe/walk-up/lupe-walk-up-02.png'
  }
} as const;



/** Prototipo de escala y distribución espacial de Las Tierras del Fuego. */
export class FireLandsScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private facing: Facing = 'side';
  private ui!: PlayableUiController;
  private lastStatusCell = '';
  private mapKey!: Phaser.Input.Keyboard.Key;
  private overviewEnabled = false;
  private lastDamageAt = -FIRE_DAMAGE_COOLDOWN_MS;
  private gameOver = false;
  private villagers: FireVillager[] = [];

  constructor() {
    super('FireLandsScene');
  }

  init(data: FireLandsSceneData): void {
    this.characterId = data.characterId ?? 'tiana';
    this.facing = 'side';
    this.lastStatusCell = '';
    this.overviewEnabled = false;
    this.lastDamageAt = -FIRE_DAMAGE_COOLDOWN_MS;
    this.gameOver = false;
  }

  preload(): void {
    this.load.image(BACKGROUND_TEXTURE_KEY, './assets/world/fire-lands-world-01.webp');
    for (const house of FIRE_LANDS_HOUSES) {
      this.load.image(`fire-house-${house.id}`, `./assets/world/fire-lands/houses/${house.id}.webp`);
    }
    for (const type of Object.keys(FIRE_LANDS_PROP_TYPES)) {
      this.load.image(`fire-prop-${type}`, `./assets/world/fire-lands/props/${type}.webp`);
    }
    preloadFireVillagers(this);
    preloadPlayableUiAssets(this);
    const characterKey = this.characterId === 'lupe' ? 'lupe' : 'tiana';
    Object.entries(CHARACTER_ASSETS[characterKey]).forEach(([key, path]) => {
      this.load.image(`fire-lands-player-${key}`, path);
    });
  }

  create(): void {
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.setBackgroundColor('#000000');

    // Fondo estático definitivo: ocupa exactamente el tablero 128x96.
    // Sin polígonos de colores, textos de zonas ni puentes provisionales.
    this.add.image(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, BACKGROUND_TEXTURE_KEY)
      .setDisplaySize(WORLD_WIDTH, WORLD_HEIGHT)
      .setDepth(0);
    for (const house of FIRE_LANDS_HOUSES) {
      const x = house.x * FIRE_LANDS_ART_SCALE;
      const y = house.y * FIRE_LANDS_ART_SCALE;
      this.add.image(x, y, `fire-house-${house.id}`)
        .setOrigin(0.5, 1)
        .setDisplaySize(house.width * FIRE_LANDS_ART_SCALE, house.height * FIRE_LANDS_ART_SCALE)
        .setDepth(y);
    }
    for (const prop of FIRE_LANDS_PROPS) {
      const dimensions = FIRE_LANDS_PROP_TYPES[prop.type];
      const y = prop.y * FIRE_LANDS_ART_SCALE;
      this.add.image(prop.x * FIRE_LANDS_ART_SCALE, y, `fire-prop-${prop.type}`)
        .setOrigin(0.5, 1)
        .setDisplaySize(dimensions.width * FIRE_LANDS_ART_SCALE, dimensions.height * FIRE_LANDS_ART_SCALE)
        .setDepth(y);
    }
    this.villagers = createFireVillagers(this);
    this.createPlayer();
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.mapKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.M);

    this.cameras.main.setZoom(2);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.fadeIn(500, 18, 5, 2);

    const progress = getVillageProgress();
    const character = characters.find((item) => item.id === this.characterId) ?? characters[0];
    this.ui = createPlayableUi(
      this, this.characterId, character.name, progress.energy, progress.coins
    );
    this.registry.set('arkanis.player.energy', progress.energy);
    this.registry.set('arkanis.player.coins', progress.coins);
    this.updateCellStatus();
  }

  update(time: number, delta: number): void {
    if (this.gameOver) return;
    updateFireVillagers(this.villagers, delta);
    if (Phaser.Input.Keyboard.JustDown(this.mapKey)) this.toggleOverview();
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0);
    let x = 0;
    let y = 0;
    if (this.cursors.left.isDown || this.ui.touchDirections.left) x -= 1;
    if (this.cursors.right.isDown || this.ui.touchDirections.right) x += 1;
    if (this.cursors.up.isDown || this.ui.touchDirections.up) y -= 1;
    if (this.cursors.down.isDown || this.ui.touchDirections.down) y += 1;

    if (x === 0 && y === 0) {
      this.player.anims.stop();
      this.player.setTexture('fire-lands-player-' + (this.facing === 'side' ? 'side' : this.facing));
      this.checkDamageTile(time);
      return;
    }

    const movement = new Phaser.Math.Vector2(x, y).normalize();
    const distance = PLAYER_SPEED * (Math.min(delta, 50) / 1000);
    const dx = movement.x * distance;
    const dy = movement.y * distance;

    // Keep feet on the actual painted surfaces, including narrow bridge decks.
    // Small steps prevent skipped edges; axis separation allows sliding along them.
    const steps = Math.max(1, Math.ceil(distance / 3));
    for (let step = 0; step < steps; step += 1) {
      if (this.isWalkableFootPoint(this.player.x + dx / steps, this.player.y)) {
        this.player.x += dx / steps;
      }
      if (this.isWalkableFootPoint(this.player.x, this.player.y + dy / steps)) {
        this.player.y += dy / steps;
      }
    }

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
    this.player.anims.play('fire-lands-walk-' + this.facing, true);
    this.player.setDepth(this.player.y + 20);
    this.updateCellStatus();
    this.checkDamageTile(time);
  }

  private toggleOverview(): void {
    this.overviewEnabled = !this.overviewEnabled;
    if (this.overviewEnabled) {
      this.cameras.main.stopFollow();
      const zoom = Math.min(this.scale.width / WORLD_WIDTH, this.scale.height / WORLD_HEIGHT) * 0.92;
      this.cameras.main.setZoom(zoom);
      this.cameras.main.centerOn(WORLD_WIDTH / 2, WORLD_HEIGHT / 2);
    } else {
      this.cameras.main.setZoom(2);
      this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    }
    this.lastStatusCell = '';
    this.updateCellStatus();
  }

  private getFootCell(spriteX: number, spriteY: number): { column: number; row: number } | null {
    const footY = spriteY + FOOT_OFFSET_Y;
    if (spriteX < 0 || spriteX >= WORLD_WIDTH || footY < 0 || footY >= WORLD_HEIGHT) return null;
    return {
      column: Math.floor(spriteX / GRID_SIZE) + 1,
      row: Math.floor(footY / GRID_SIZE) + 1
    };
  }

  private updateCellStatus(): void {
    const foot = this.getFootCell(this.player.x, this.player.y);
    if (!foot) return;
    const cell = `${foot.column}:${foot.row}`;
    if (cell === this.lastStatusCell) return;
    this.lastStatusCell = cell;
    const zone = FIRE_DAMAGE_CELLS.has(cell) ? ' · PELIGRO' : '';
    this.ui.updateStatus(
      `TIERRAS DEL FUEGO${zone}`
      + (this.overviewEnabled ? ' · M: VOLVER' : ' · M: VER MAPA')
    );
  }

  private isWalkableFootPoint(spriteX: number, spriteY: number): boolean {
    return isFireLandsWalkable(spriteX, spriteY + FOOT_OFFSET_Y);
  }

  private checkDamageTile(time: number): void {
    const foot = this.getFootCell(this.player.x, this.player.y);
    if (!foot || !FIRE_DAMAGE_CELLS.has(`${foot.column}:${foot.row}`)) return;
    if (time - this.lastDamageAt < FIRE_DAMAGE_COOLDOWN_MS) return;
    this.lastDamageAt = time;

    const cellKey = `${foot.column}:${foot.row}`;
    const damage = FIRE_DAMAGE_10_PERCENT_CELLS.has(cellKey)
      ? FIRE_DAMAGE_10_PERCENT_AMOUNT
      : FIRE_DAMAGE_AMOUNT;
    const nextEnergy = Math.max(0, getVillageProgress().energy - damage);
    setVillageEnergy(nextEnergy);
    this.registry.set('arkanis.player.energy', nextEnergy);
    this.ui.updateEnergy(nextEnergy);
    this.cameras.main.shake(180, 0.007);
    this.player.setTint(0xff5544);
    this.time.delayedCall(180, () => {
      if (this.player.active) this.player.clearTint();
    });

    if (nextEnergy === 0) {
      this.gameOver = true;
      this.player.anims.stop();
      this.time.delayedCall(220, () => {
        this.scene.launch('GameOverScene', {
          characterId: this.characterId,
          sourceSceneKey: 'FireLandsScene'
        });
        this.scene.pause();
      });
    }
  }

  private createPlayer(): void {
    const makeAnimation = (key: Facing, frames: string[]): void => {
      const animationKey = `fire-lands-walk-${key}`;
      if (this.anims.exists(animationKey)) return;

      this.anims.create({
        key: animationKey,
        frames: frames.map((frame) => ({ key: frame })),
        frameRate: key === 'side' ? 8 : 6,
        repeat: -1
      });
    };

    makeAnimation('down', ['fire-lands-player-down1', 'fire-lands-player-down2']);
    makeAnimation('side', [
      'fire-lands-player-side1',
      'fire-lands-player-side',
      'fire-lands-player-side2',
      'fire-lands-player-side'
    ]);
    makeAnimation('up', ['fire-lands-player-up1', 'fire-lands-player-up2']);

    this.player = this.physics.add.sprite(
      PLAYER_START.x,
      PLAYER_START.y,
      'fire-lands-player-side'
    );

    this.player
      .setDisplaySize(PLAYER_SIZE, PLAYER_SIZE)
      .setDepth(PLAYER_START.y + 20)
      .setCollideWorldBounds(true);

    (this.player.body as Phaser.Physics.Arcade.Body)
      .setSize(28, 24)
      .setOffset(18, 36);
  }

}
