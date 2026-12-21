import { claimCoins, hasCoinClaim } from '../coinWallet';
import { getCharacterAssets } from '../characterAssets';
import { registerAdventureMapPosition } from '../adventurePause';
import * as Phaser from 'phaser';
import { characters, type CharacterId } from '../gameData';
import {
  createPlayableUi,
  preloadPlayableUiAssets,
  type PlayableUiController
} from '../playableSceneUi';
import { canEnterDesertMaze, getVillageProgress, hasUsableDesertCarpet, setVillageEnergy } from '../villageProgress';
import {
  DESERT_ROUTE_SCORPION_PATROLS, DESERT_ROUTE_COINS,
  DESERT_WALKABLE_CELLS,
  isDesertWalkableFootPoint
} from '../desertWalkableGrid';

interface DesertSceneData {
  characterId?: CharacterId;
  mazeAccessNotice?: boolean;
}

type Facing = 'down' | 'up' | 'side';

const GRID_SIZE = 32;
const WORLD_COLUMNS = 90;
const WORLD_ROWS = 22;
const WORLD_WIDTH = WORLD_COLUMNS * GRID_SIZE;
const WORLD_HEIGHT = WORLD_ROWS * GRID_SIZE;
const GRID_TEXTURE_KEY = 'desert-grid-guide';
const DESERT_BACKGROUND_KEY = 'desert-world-01';

const DESERT_BUILDINGS = [
  {
    key: 'desert-building-house-awning-01',
    path: './assets/world/desert/buildings/Mercado de adobe del desierto.png',
    column: 13,
    row: 11,
    width: 160,
    height: 144
  },
  {
    key: 'desert-building-house-terrace-01',
    path: './assets/world/desert/buildings/Casa de adobe del desierto con terrazas.png',
    column: 20,
    row: 12,
    width: 160,
    height: 144
  },
  {
    key: 'desert-building-dome-01',
    path: './assets/world/desert/buildings/Casa desértica isométrica con cúpula y toldos.png',
    column: 27,
    row: 12,
    width: 144,
    height: 176
  },
  {
    key: 'desert-building-market-tent-01',
    path: './assets/world/desert/buildings/Mercado desértico bajo una carpa roja.png',
    column: 19,
    row: 18,
    width: 144,
    height: 128
  },
  {
    key: 'desert-building-market-tent-01',
    path: './assets/world/desert/buildings/Mercado desértico bajo una carpa roja.png',
    column: 12,
    row: 14,
    width: 144,
    height: 128
  },
  {
    key: 'desert-building-market-tent-01',
    path: './assets/world/desert/buildings/Mercado desértico bajo una carpa roja.png',
    column: 22,
    row: 16,
    width: 144,
    height: 128
  },
  {
    key: 'desert-building-market-tent-01',
    path: './assets/world/desert/buildings/Mercado desértico bajo una carpa roja.png',
    column: 61,
    row: 18,
    width: 144,
    height: 128,
    depthOffset: 32
  }
] as const;

const DESERT_PALMS = [
  {
    key: 'desert-palm-tall-01',
    path: './assets/world/desert/vegetation/Palmera desértica en estilo píxel.png',
    column: 10,
    row: 7,
    width: 92,
    height: 192
  },
  {
    key: 'desert-palm-medium-01',
    path: './assets/world/desert/vegetation/Palmera tropical en terreno arenoso.png',
    column: 11,
    row: 10,
    width: 82,
    height: 160
  },
  {
    key: 'desert-palm-tall-01',
    path: './assets/world/desert/vegetation/Palmera desértica en estilo píxel.png',
    column: 11,
    row: 12,
    width: 92,
    height: 192
  },
  {
    key: 'desert-palm-medium-01',
    path: './assets/world/desert/vegetation/Palmera tropical en terreno arenoso.png',
    column: 27,
    row: 5,
    width: 82,
    height: 160
  },
  {
    key: 'desert-palm-tall-01',
    path: './assets/world/desert/vegetation/Palmera desértica en estilo píxel.png',
    column: 26,
    row: 7,
    width: 92,
    height: 192
  },
  {
    key: 'desert-palm-medium-01',
    path: './assets/world/desert/vegetation/Palmera tropical en terreno arenoso.png',
    column: 30,
    row: 11,
    width: 82,
    height: 160
  },
  {
    key: 'desert-palm-tall-01',
    path: './assets/world/desert/vegetation/Palmera desértica en estilo píxel.png',
    column: 20,
    row: 16,
    width: 92,
    height: 192
  }
] as const;

const PLAYER_SIZE = 64;
const PLAYER_SPEED = 180;
const PLAYER_FOOT_OFFSET_Y = 20;
const PLAYER_START_CELL = { column: 5, row: 12 } as const;
const PLAYER_START = {
  x: (PLAYER_START_CELL.column - 0.5) * GRID_SIZE,
  // Colocamos el centro entre los pies exactamente en C5/F12.
  y: (PLAYER_START_CELL.row - 0.5) * GRID_SIZE - PLAYER_FOOT_OFFSET_Y
} as const;

const PLAYER_FRONT_DEPTH_CELLS = new Set([
  '17:18',
  '20:18',
  '21:18',
  '24:16',
  '14:14',
  '10:14',
  '25:12'
]);
const PLAYER_FRONT_DEPTH_BONUS = 2000;

export type DesertEntranceId = 'temple' | 'shop' | 'maze';

export const DESERT_ENTRANCES = {
  temple: {
    columns: [18, 19],
    row: 6,
    // El acceso está pegado al borde superior de F6: el personaje debe
    // subir todo lo posible dentro de C18/F6 o C19/F6.
    triggerY: (6 - 1) * GRID_SIZE,
    edgeTolerance: 3
  },
  shop: {
    column: 59,
    row: 18,
    // La entrada se activa al pisar cualquier punto de C59/F18.
  },
  maze: {
    column: 85,
    row: 11
  }
} as const;

export function getDesertEntranceAtFootPoint(
  footX: number,
  footY: number
): DesertEntranceId | null {
  const column = Math.floor(footX / GRID_SIZE) + 1;
  const row = Math.floor(footY / GRID_SIZE) + 1;

  const temple = DESERT_ENTRANCES.temple;
  if (
    row === temple.row &&
    temple.columns.includes(column as 18 | 19) &&
    footY <= temple.triggerY + temple.edgeTolerance
  ) {
    return 'temple';
  }

  const shop = DESERT_ENTRANCES.shop;
  if (column === shop.column && row === shop.row) {
    return 'shop';
  }

  const maze = DESERT_ENTRANCES.maze;
  if (column === maze.column && row === maze.row) {
    return 'maze';
  }

  return null;
}

const MAGIC_RAY_SPEED = 430;
const MAGIC_RAY_SPAWN_OFFSET = 36;
const MAGIC_RAY_LIFETIME = 900;

const DESERT_SNAKE_PATROLS = [
  {
    points: [
      { column: 26, row: 10 },
      { column: 14, row: 10 }
    ]
  },
  {
    points: [
      { column: 57, row: 12 },
      { column: 39, row: 12 }
    ]
  },
  {
    points: [
      { column: 68, row: 14 },
      { column: 56, row: 14 }
    ]
  },
  {
    points: [
      { column: 77, row: 13 },
      { column: 72, row: 13 }
    ]
  },
  {
    points: [
      { column: 82, row: 15 },
      { column: 82, row: 14 },
      { column: 76, row: 14 },
      { column: 76, row: 15 }
    ]
  }
] as const;

const DESERT_ROCKS = [
  { column: 57, row: 12 },
  { column: 39, row: 12 },
  { column: 68, row: 14 },
  { column: 56, row: 14 },
  { column: 77, row: 13 },
  { column: 72, row: 13 },
  { column: 82, row: 15 },
  { column: 76, row: 15 }
] as const;

const DESERT_SCORPION_PATROLS = [
  {
    points: [
      { column: 76, row: 15 },
      { column: 76, row: 13 }
    ]
  },
  {
    points: [
      { column: 68, row: 14 },
      { column: 68, row: 11 }
    ]
  },
  {
    points: [
      { column: 56, row: 14 },
      { column: 57, row: 12 }
    ]
  },
  {
    points: [
      { column: 39, row: 12 },
      { column: 39, row: 14 }
    ]
  },
  {
    points: [
      { column: 16, row: 14 }
    ]
  },
  {
    points: [
      { column: 16, row: 17 }
    ]
  },
  ...DESERT_ROUTE_SCORPION_PATROLS
] as const;

const SNAKE_SPEED = 72;
const SNAKE_WIDTH = 38;
const SNAKE_HEIGHT = 19;
const SNAKE_DAMAGE = 20;

const SCORPION_SPEED = 58;
const SCORPION_SIZE = 20;
const SCORPION_ROUTE_SIZE = 26;
const SCORPION_ROUTE_SPEED = 64;
const SCORPION_DAMAGE = 20;

const REGISTRY_ENERGY_KEY = 'arkanis.player.energy';

/**
 * El Desierto de Mil Soles.
 *
 * Mundo horizontal grande:
 * - 90 columnas
 * - 22 filas
 * - celdas de 32×32 px
 * - 2880×704 px lógicos
 *
 * El fondo visual se dibuja como una única composición inmóvil.
 * Personaje, NPC, enemigos, construcciones adicionales y objetos
 * interactivos se montan encima.
 */
export class DesertScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private spaceKey!: Phaser.Input.Keyboard.Key;
  private ui!: PlayableUiController;
  private facing: Facing = 'side';
  private direction = new Phaser.Math.Vector2(1, 0);
  private lastShotAt = 0;
  private mazeAccessNotice = false;
  private mazeEntranceHint = false;
  private routeCoins = new Map<string, Phaser.GameObjects.Image>();
  private snakes: Phaser.Physics.Arcade.Sprite[] = [];
  private scorpions: Phaser.Physics.Arcade.Sprite[] = [];
  private magicRays: Phaser.Physics.Arcade.Image[] = [];
  private isGameOver = false;
  private transitioningToInterior = false;

  constructor() {
    super('DesertScene');
  }

  init(data: DesertSceneData): void {
    this.characterId = data.characterId ?? 'tiana';
    this.mazeAccessNotice = data.mazeAccessNotice === true;
    this.mazeEntranceHint = false;
    this.routeCoins.clear();
    this.facing = 'side';
    this.direction.set(1, 0);
    this.lastShotAt = 0;
    this.snakes = [];
    this.scorpions = [];
    this.magicRays = [];
    this.isGameOver = false;
    this.transitioningToInterior = false;
  }

  preload(): void {
    this.load.image(
      DESERT_BACKGROUND_KEY,
      './assets/world/desert/desert-world-01.png'
    );

    const loadedBuildingKeys = new Set<string>();
    DESERT_BUILDINGS.forEach((building) => {
      if (loadedBuildingKeys.has(building.key)) return;
      loadedBuildingKeys.add(building.key);
      this.load.image(building.key, building.path);
    });

    const loadedPalmKeys = new Set<string>();
    DESERT_PALMS.forEach((palm) => {
      if (loadedPalmKeys.has(palm.key)) return;
      loadedPalmKeys.add(palm.key);
      this.load.image(palm.key, palm.path);
    });

    this.load.image(
      'desert-snake-01',
      './assets/world/desert/enemies/snakes/serpiente-01.png'
    );
    this.load.image(
      'desert-snake-02',
      './assets/world/desert/enemies/snakes/serpiente-02.png'
    );
    this.load.image(
      'desert-rock-01',
      './assets/world/desert/props/Montón de rocas desérticas estilizadas.png'
    );
    this.load.image(
      'desert-scorpion-down-01',
      './assets/world/desert/enemies/scorpions/escorpion_down_01.png'
    );
    this.load.image(
      'desert-scorpion-up-01',
      './assets/world/desert/enemies/scorpions/escorpion_up_01.png'
    );

    preloadPlayableUiAssets(this);

    Object.entries(getCharacterAssets(this.characterId)).forEach(([key, path]) => {
      this.load.image(`desert-player-${this.characterId}-${key}`, path);
    });
  }

  create(): void {
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.setBackgroundColor('#b98245');

    this.createWorldBackground();
    this.createBuildings();
    this.createPalms();
    this.createPlayer();
    this.createRocks();
    this.createSnakes();
    this.createScorpions();
    this.createRouteCoins();

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.spaceKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    this.cameras.main.setZoom(2);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.fadeIn(700, 8, 5, 2);

    const progress = getVillageProgress();
    const character = characters.find((item) => item.id === this.characterId) ?? characters[0];

    registerAdventureMapPosition(this,()=>({x:this.player.x/WORLD_WIDTH,y:this.player.y/WORLD_HEIGHT}));
    this.ui = createPlayableUi(
      this,
      this.characterId,
      character.name,
      progress.energy,
      { carpetOwned: hasUsableDesertCarpet() }
    );

    // Registry sigue reflejando el estado actual para futuras transiciones.
    this.registry.set(REGISTRY_ENERGY_KEY, progress.energy);
    if (this.mazeAccessNotice) {
      this.showMazeCarpetHint();
      this.time.delayedCall(5000, () => { if (!this.mazeEntranceHint) this.ui.updateStatus(''); });
    }
    this.registry.set('arkanis.player.desertCarpetPurchased', progress.desertCarpetPurchased);
    const retry=()=>{
      this.isGameOver=false;
      this.player.body?.reset(PLAYER_START.x,PLAYER_START.y);
      this.player.clearTint();
      this.input.keyboard?.resetKeys();
      for(const d of ['left','right','up','down'] as const)this.ui.touchDirections[d]=false;
      this.ui.consumeShootRequest();
      for(const shot of this.magicRays) shot.destroy();
      this.magicRays=[];
      this.cameras.main.centerOn(PLAYER_START.x,PLAYER_START.y);
      this.ui.updateEnergy(getVillageProgress().energy);
    };
    this.events.on('adventure-retry',retry);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.events.off('adventure-retry',retry));
  }

  update(time: number, delta: number): void {
    if (this.isGameOver) return;

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0);

    let x = 0;
    let y = 0;

    if (this.cursors.left.isDown || this.ui.touchDirections.left) x -= 1;
    if (this.cursors.right.isDown || this.ui.touchDirections.right) x += 1;
    if (this.cursors.up.isDown || this.ui.touchDirections.up) y -= 1;
    if (this.cursors.down.isDown || this.ui.touchDirections.down) y += 1;

    if (x !== 0 || y !== 0) {
      const movement = new Phaser.Math.Vector2(x, y).normalize();
      const distance = PLAYER_SPEED * (delta / 1000);
      this.movePlayerWithinWalkableGrid(
        movement.x * distance,
        movement.y * distance
      );
      this.direction.copy(movement);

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

      this.player.anims.play(`desert-walk-${this.characterId}-${this.facing}`, true);
    } else {
      this.player.anims.stop();
      const idleKey = this.facing === 'side' ? 'side' : this.facing;
      this.player.setTexture(`desert-player-${this.characterId}-${idleKey}`);
    }

    this.applyTempleStairsScale();
    this.collectRouteCoins();
    if (this.checkInteriorEntrance()) return;
    this.updateWorldDepths();
    this.updateSnakes();
    if (this.isGameOver) return;
    this.updateScorpions(time);
    if (this.isGameOver) return;

    const keyboardShot = Phaser.Input.Keyboard.JustDown(this.spaceKey);
    const touchShot = this.ui.consumeShootRequest();

    if ((keyboardShot || touchShot) && time - this.lastShotAt > 250) {
      this.shootMagicRay();
      this.lastShotAt = time;
    }
  }

  private createRouteCoins(): void {
    for (const coin of DESERT_ROUTE_COINS) {
      if (hasCoinClaim(coin.id)) continue;
      const image=this.add.image(coin.x,coin.y-11,'playable-coin').setDisplaySize(16,16).setDepth(coin.y+3);
      this.routeCoins.set(coin.id,image);
    }
  }

  private collectRouteCoins(): void {
    const feet=this.player.y+PLAYER_FOOT_OFFSET_Y;
    for (const coin of DESERT_ROUTE_COINS) {
      const image=this.routeCoins.get(coin.id);
      if (!image || Math.hypot(this.player.x-coin.x,feet-coin.y)>19) continue;
      if (claimCoins(coin.id,1)) this.ui.pulseCoins();
      image.destroy();this.routeCoins.delete(coin.id);
    }
  }

  private showMazeCarpetHint(): void {
    this.ui.updateStatus('Necesitas una alfombra de la tienda para entrar al laberinto.');
  }

  private checkInteriorEntrance(): boolean {
    if (this.transitioningToInterior) return true;

    const footX = this.player.x;
    const footY = this.player.y + PLAYER_FOOT_OFFSET_Y;
    const entrance = getDesertEntranceAtFootPoint(footX, footY);

    if (entrance === 'maze' && !canEnterDesertMaze()) {
      if (!this.mazeEntranceHint) this.showMazeCarpetHint();
      this.mazeEntranceHint = true;
      return false;
    }
    if (this.mazeEntranceHint) { this.mazeEntranceHint = false; this.ui.updateStatus(''); }
    if (entrance !== 'temple' && entrance !== 'shop' && entrance !== 'maze') return false;

    this.transitioningToInterior = true;
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0);
    this.player.anims.stop();

    this.cameras.main.fadeOut(240, 8, 5, 2);
    this.cameras.main.once(
      Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
      () => {
        this.scene.sleep();
        const targetScene =
          entrance === 'temple'
            ? 'TempleScene'
            : entrance === 'shop'
              ? 'DesertMarketScene'
              : 'MazeScene';

        this.scene.launch(targetScene, { characterId: this.characterId });
      }
    );

    return true;
  }

  public returnFromTemple(): void {
    const returnColumn = 18;
    const returnFootY = (6 - 0.25) * GRID_SIZE;

    this.player.setPosition(
      (returnColumn - 0.5) * GRID_SIZE,
      returnFootY - PLAYER_FOOT_OFFSET_Y
    );
    this.player.setDisplaySize(PLAYER_SIZE, PLAYER_SIZE);
    this.facing = 'down';
    this.direction.set(0, 1);
    this.player.setFlipX(false);
    this.player.setTexture(`desert-player-${this.characterId}-down`);
    this.transitioningToInterior = false;
    this.updateWorldDepths();
  }

  public returnFromShop(): void {
    const returnColumn = 58;
    const returnRow = 18;

    this.player.setPosition(
      (returnColumn - 0.5) * GRID_SIZE,
      (returnRow - 0.5) * GRID_SIZE - PLAYER_FOOT_OFFSET_Y
    );
    this.player.setDisplaySize(PLAYER_SIZE, PLAYER_SIZE);
    this.facing = 'side';
    this.direction.set(-1, 0);
    this.player.setFlipX(true);
    this.player.setTexture(`desert-player-${this.characterId}-side`);
    this.transitioningToInterior = false;

    const progress = getVillageProgress();
    this.ui.updateCarpetOwned(hasUsableDesertCarpet());
    this.registry.set('arkanis.player.desertCarpetPurchased', progress.desertCarpetPurchased);
    this.updateWorldDepths();
  }

  public returnFromMaze(): void {
    const returnColumn = 84;
    const returnRow = 11;

    this.player.setPosition(
      (returnColumn - 0.5) * GRID_SIZE,
      (returnRow - 0.5) * GRID_SIZE - PLAYER_FOOT_OFFSET_Y
    );
    this.player.setDisplaySize(PLAYER_SIZE, PLAYER_SIZE);
    this.facing = 'side';
    this.direction.set(-1, 0);
    this.player.setFlipX(true);
    this.player.setTexture(`desert-player-${this.characterId}-side`);
    this.transitioningToInterior = false;
    this.updateWorldDepths();
  }

  private createWorldBackground(): void {
    this.add.image(
      WORLD_WIDTH / 2,
      WORLD_HEIGHT / 2,
      DESERT_BACKGROUND_KEY
    )
      .setDisplaySize(WORLD_WIDTH, WORLD_HEIGHT)
      .setDepth(0);
  }

  private createBuildings(): void {
    DESERT_BUILDINGS.forEach((building) => {
      const x = (building.column - 0.5) * GRID_SIZE;
      const baseY = building.row * GRID_SIZE;

      const depthOffset = 'depthOffset' in building ? building.depthOffset : 0;
      const sortY = baseY - depthOffset;

      this.add.image(x, baseY, building.key)
        .setOrigin(0.5, 1)
        .setDisplaySize(building.width, building.height)
        .setDepth(sortY);
    });
  }

  private createPalms(): void {
    DESERT_PALMS.forEach((palm) => {
      const x = (palm.column - 0.5) * GRID_SIZE;
      const baseY = palm.row * GRID_SIZE;

      this.add.image(x, baseY, palm.key)
        .setOrigin(0.5, 1)
        .setDisplaySize(palm.width, palm.height)
        .setDepth(baseY);
    });
  }

  private movePlayerWithinWalkableGrid(dx: number, dy: number): void {
    const maxStep = 4;
    const steps = Math.max(
      1,
      Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / maxStep)
    );
    const stepX = dx / steps;
    const stepY = dy / steps;

    for (let index = 0; index < steps; index += 1) {
      const nextX = this.player.x + stepX;
      if (isDesertWalkableFootPoint(nextX, this.player.y)) {
        this.player.x = nextX;
      }

      const nextY = this.player.y + stepY;
      if (isDesertWalkableFootPoint(this.player.x, nextY)) {
        this.player.y = nextY;
      }
    }
  }

  private applyTempleStairsScale(): void {
    const footX = this.player.x;
    const footY = this.player.y + PLAYER_FOOT_OFFSET_Y;
    const column = Math.floor(footX / GRID_SIZE) + 1;
    const row = Math.floor(footY / GRID_SIZE) + 1;

    let scale = 1;

    if (column === 18 || column === 19) {
      if (row === 7) scale = 0.8;
      else if (row === 6) scale = 0.6;
      else if (row === 5) scale = 0.4;
    }

    this.player.setDisplaySize(PLAYER_SIZE * scale, PLAYER_SIZE * scale);
  }

  private updateWorldDepths(): void {
    const footX = this.player.x;
    const footY = this.player.y + PLAYER_FOOT_OFFSET_Y;
    const column = Math.floor(footX / GRID_SIZE) + 1;
    const row = Math.floor(footY / GRID_SIZE) + 1;
    const forceFront = PLAYER_FRONT_DEPTH_CELLS.has(`${column}:${row}`);

    this.player.setDepth(footY + (forceFront ? PLAYER_FRONT_DEPTH_BONUS : 0));
  }

  private createRocks(): void {
    DESERT_ROCKS.forEach((rock) => {
      const x = (rock.column - 0.5) * GRID_SIZE;
      const baseY = rock.row * GRID_SIZE;

      this.add.image(x, baseY, 'desert-rock-01')
        .setOrigin(0.5, 1)
        .setDisplaySize(48, 32)
        .setDepth(baseY);
    });
  }

  private createSnakes(): void {
    if (!this.anims.exists('desert-snake-slither')) {
      this.anims.create({
        key: 'desert-snake-slither',
        frames: [
          { key: 'desert-snake-01' },
          { key: 'desert-snake-02' }
        ],
        frameRate: 5,
        repeat: -1
      });
    }

    this.snakes = DESERT_SNAKE_PATROLS.map((patrol) => {
      const firstPoint = patrol.points[0];
      const startX = (firstPoint.column - 0.5) * GRID_SIZE;
      const startY = (firstPoint.row - 0.5) * GRID_SIZE;
      const points = patrol.points.map((point) => ({
        x: (point.column - 0.5) * GRID_SIZE,
        y: (point.row - 0.5) * GRID_SIZE
      }));

      const snake = this.physics.add.sprite(startX, startY, 'desert-snake-01');

      snake
        .setDisplaySize(SNAKE_WIDTH, SNAKE_HEIGHT)
        .setDepth(startY)
        .setData('patrolPoints', points)
        .setData('patrolIndex', 1)
        .setData('patrolDirection', 1)
        .setData('touchingPlayerCell', false);

      const body = snake.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setSize(SNAKE_WIDTH * 0.8, SNAKE_HEIGHT * 0.7, true);

      snake.play('desert-snake-slither');
      this.setSnakeVelocityToTarget(snake);

      return snake;
    });
  }

  private setSnakeVelocityToTarget(snake: Phaser.Physics.Arcade.Sprite): void {
    const points = snake.getData('patrolPoints') as Array<{ x: number; y: number }>;
    const index = snake.getData('patrolIndex') as number;
    const target = points[index];
    const body = snake.body as Phaser.Physics.Arcade.Body;

    const direction = new Phaser.Math.Vector2(target.x - snake.x, target.y - snake.y);
    if (direction.lengthSq() === 0) {
      body.setVelocity(0, 0);
      return;
    }

    direction.normalize();
    body.setVelocity(direction.x * SNAKE_SPEED, direction.y * SNAKE_SPEED);

    if (Math.abs(direction.x) > 0.1) {
      snake.setFlipX(direction.x > 0);
    }
  }

  private updateSnakes(): void {
    const playerFootX = this.player.x;
    const playerFootY = this.player.y + PLAYER_FOOT_OFFSET_Y;
    const playerColumn = Math.floor(playerFootX / GRID_SIZE) + 1;
    const playerRow = Math.floor(playerFootY / GRID_SIZE) + 1;

    for (const snake of this.snakes) {
      if (!snake.active) continue;

      const points = snake.getData('patrolPoints') as Array<{ x: number; y: number }>;
      let index = snake.getData('patrolIndex') as number;
      let patrolDirection = snake.getData('patrolDirection') as number;
      const target = points[index];

      snake.setDepth(snake.y);

      const distanceToTarget = Phaser.Math.Distance.Between(snake.x, snake.y, target.x, target.y);
      if (distanceToTarget <= 3) {
        snake.setPosition(target.x, target.y);

        if (index === points.length - 1 && patrolDirection === 1) {
          patrolDirection = -1;
        } else if (index === 0 && patrolDirection === -1) {
          patrolDirection = 1;
        }

        index += patrolDirection;
        snake.setData('patrolIndex', index);
        snake.setData('patrolDirection', patrolDirection);
        this.setSnakeVelocityToTarget(snake);
      }

      const snakeGroundX = snake.x;
      const snakeGroundY = snake.y + SNAKE_HEIGHT / 2;
      const snakeColumn = Math.floor(snakeGroundX / GRID_SIZE) + 1;
      const snakeRow = Math.floor(snakeGroundY / GRID_SIZE) + 1;
      const sameCell = snakeColumn === playerColumn && snakeRow === playerRow;
      const wasTouching = snake.getData('touchingPlayerCell') === true;

      if (sameCell && !wasTouching) {
        this.damagePlayer(SNAKE_DAMAGE);
        if (this.isGameOver) return;
      }
      snake.setData('touchingPlayerCell', sameCell);

      for (const ray of this.magicRays) {
        if (!ray.active) continue;

        const rayColumn = Math.floor(ray.x / GRID_SIZE) + 1;
        const rayRow = Math.floor(ray.y / GRID_SIZE) + 1;

        if (rayColumn === snakeColumn && rayRow === snakeRow) {
          ray.destroy();
          snake.destroy();
          break;
        }
      }
    }

    this.snakes = this.snakes.filter((snake) => snake.active);
    this.magicRays = this.magicRays.filter((ray) => ray.active);
  }

  private createScorpions(): void {
    this.scorpions = DESERT_SCORPION_PATROLS.map((patrol) => {
      const firstPoint = patrol.points[0];
      const startX = (firstPoint.column - 0.5) * GRID_SIZE;
      const startY = (firstPoint.row - 0.5) * GRID_SIZE;
      const points = patrol.points.map((point) => ({
        x: (point.column - 0.5) * GRID_SIZE,
        y: (point.row - 0.5) * GRID_SIZE
      }));

      const moving = points.length > 1;
      const route = 'route' in patrol;
      const size = route ? SCORPION_ROUTE_SIZE : SCORPION_SIZE;
      const initialTexture = moving && points[1].y < points[0].y
        ? 'desert-scorpion-up-01'
        : 'desert-scorpion-down-01';

      const scorpion = this.physics.add.sprite(startX, startY, initialTexture);

      scorpion
        .setDisplaySize(size, size)
        .setDepth(startY)
        .setData('route', route)
        .setData('patrolPoints', points)
        .setData('patrolIndex', moving ? 1 : 0)
        .setData('patrolDirection', 1)
        .setData('moving', moving)
        .setData('touchingPlayerCell', false)
        .setData('nextMirrorAt', 0);

      const body = scorpion.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setSize(SCORPION_SIZE * 0.75, SCORPION_SIZE * 0.75, true);

      if (moving) this.setScorpionVelocityToTarget(scorpion);
      else body.setVelocity(0, 0);

      return scorpion;
    });
  }

  private setScorpionVelocityToTarget(scorpion: Phaser.Physics.Arcade.Sprite): void {
    const points = scorpion.getData('patrolPoints') as Array<{ x: number; y: number }>;
    const index = scorpion.getData('patrolIndex') as number;
    const target = points[index];
    const body = scorpion.body as Phaser.Physics.Arcade.Body;

    const direction = new Phaser.Math.Vector2(target.x - scorpion.x, target.y - scorpion.y);
    if (direction.lengthSq() === 0) {
      body.setVelocity(0, 0);
      return;
    }

    direction.normalize();
    const route = scorpion.getData('route') === true;
    const speed = route ? SCORPION_ROUTE_SPEED : SCORPION_SPEED;
    body.setVelocity(direction.x * speed, direction.y * speed);

    if (direction.y < -0.1) {
      scorpion.setTexture('desert-scorpion-up-01');
    } else if (direction.y > 0.1) {
      scorpion.setTexture('desert-scorpion-down-01');
    } else {
      scorpion.setTexture(direction.x < 0 ? 'desert-scorpion-up-01' : 'desert-scorpion-down-01');
    }
    const size = route ? SCORPION_ROUTE_SIZE : SCORPION_SIZE;
    scorpion.setDisplaySize(size, size);
  }

  private updateScorpions(time: number): void {
    const playerFootX = this.player.x;
    const playerFootY = this.player.y + PLAYER_FOOT_OFFSET_Y;
    const playerColumn = Math.floor(playerFootX / GRID_SIZE) + 1;
    const playerRow = Math.floor(playerFootY / GRID_SIZE) + 1;

    for (const scorpion of this.scorpions) {
      if (!scorpion.active) continue;

      const moving = scorpion.getData('moving') === true;
      const points = scorpion.getData('patrolPoints') as Array<{ x: number; y: number }>;

      if (moving) {
        let index = scorpion.getData('patrolIndex') as number;
        let patrolDirection = scorpion.getData('patrolDirection') as number;
        const target = points[index];
        const distanceToTarget = Phaser.Math.Distance.Between(
          scorpion.x,
          scorpion.y,
          target.x,
          target.y
        );

        if (distanceToTarget <= 3) {
          scorpion.setPosition(target.x, target.y);

          if (index === points.length - 1 && patrolDirection === 1) {
            patrolDirection = -1;
          } else if (index === 0 && patrolDirection === -1) {
            patrolDirection = 1;
          }

          index += patrolDirection;
          scorpion.setData('patrolIndex', index);
          scorpion.setData('patrolDirection', patrolDirection);
          this.setScorpionVelocityToTarget(scorpion);
        }

        const nextMirrorAt = scorpion.getData('nextMirrorAt') as number;
        if (time >= nextMirrorAt) {
          scorpion.toggleFlipX();
          scorpion.setData('nextMirrorAt', time + 180);
        }
      }

      scorpion.setDepth(scorpion.y);

      const scorpionColumn = Math.floor(scorpion.x / GRID_SIZE) + 1;
      const scorpionGroundY = scorpion.y + SCORPION_SIZE / 2;
      const scorpionRow = Math.floor(scorpionGroundY / GRID_SIZE) + 1;
      const sameCell = scorpion.getData('route') === true
        ? Phaser.Math.Distance.Between(scorpion.x, scorpionGroundY, playerFootX, playerFootY) <= 16
        : scorpionColumn === playerColumn && scorpionRow === playerRow;
      const wasTouching = scorpion.getData('touchingPlayerCell') === true;

      if (sameCell && !wasTouching) {
        this.damagePlayer(SCORPION_DAMAGE);
        if (this.isGameOver) return;
      }
      scorpion.setData('touchingPlayerCell', sameCell);

      for (const ray of this.magicRays) {
        if (!ray.active) continue;

        const rayColumn = Math.floor(ray.x / GRID_SIZE) + 1;
        const rayRow = Math.floor(ray.y / GRID_SIZE) + 1;

        if (rayColumn === scorpionColumn && rayRow === scorpionRow) {
          ray.destroy();
          scorpion.destroy();
          break;
        }
      }
    }

    this.scorpions = this.scorpions.filter((scorpion) => scorpion.active);
    this.magicRays = this.magicRays.filter((ray) => ray.active);
  }

  private damagePlayer(amount: number): void {
    const progress = getVillageProgress();
    const nextEnergy = Math.max(0, progress.energy - amount);

    setVillageEnergy(nextEnergy);
    this.registry.set(REGISTRY_ENERGY_KEY, nextEnergy);
    this.ui.updateEnergy(nextEnergy);

    this.cameras.main.shake(180, 0.007);
    this.player.setTint(0xff5544);
    this.time.delayedCall(180, () => {
      if (this.player.active) this.player.clearTint();
    });

    if (nextEnergy === 0 && !this.isGameOver) {
      this.isGameOver = true;
      const body = this.player.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(0);
      this.player.anims.stop();

      this.time.delayedCall(220, () => {
        this.scene.launch('GameOverScene', {
          characterId: this.characterId,
          sourceSceneKey: 'DesertScene'
        });
        this.scene.pause();
      });
    }
  }

  private createPlayer(): void {
    const makeAnimation = (key: Facing, frames: string[]): void => {
      const animationKey = `desert-walk-${this.characterId}-${key}`;
      if (this.anims.exists(animationKey)) return;

      this.anims.create({
        key: animationKey,
        frames: frames.map((frame) => ({ key: frame })),
        frameRate: key === 'side' ? 8 : 6,
        repeat: -1
      });
    };

    makeAnimation('down', [`desert-player-${this.characterId}-down1`, `desert-player-${this.characterId}-down2`]);
    makeAnimation('side', [
      `desert-player-${this.characterId}-side1`,
      `desert-player-${this.characterId}-side`,
      `desert-player-${this.characterId}-side2`,
      `desert-player-${this.characterId}-side`
    ]);
    makeAnimation('up', [`desert-player-${this.characterId}-up1`, `desert-player-${this.characterId}-up2`]);

    this.player = this.physics.add.sprite(
      PLAYER_START.x,
      PLAYER_START.y,
      `desert-player-${this.characterId}-side`
    );

    this.player
      .setDisplaySize(PLAYER_SIZE, PLAYER_SIZE)
      .setDepth(PLAYER_START.y + PLAYER_FOOT_OFFSET_Y)
      .setCollideWorldBounds(true);

    (this.player.body as Phaser.Physics.Arcade.Body)
      .setSize(28, 24)
      .setOffset(18, 36);
  }

  private shootMagicRay(): void {
    const shotDirection = this.direction.clone().normalize();
    const spawnPosition = new Phaser.Math.Vector2(this.player.x, this.player.y)
      .add(shotDirection.clone().scale(MAGIC_RAY_SPAWN_OFFSET));

    const ray = this.physics.add.image(
      spawnPosition.x,
      spawnPosition.y,
      'playable-magicRayGold'
    )
      .setDisplaySize(64, 24)
      .setRotation(shotDirection.angle())
      .setDepth(60);

    this.ui.ignoreWorldObject(ray);

    const body = ray.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(22, 22, true);
    body.setVelocity(
      shotDirection.x * MAGIC_RAY_SPEED,
      shotDirection.y * MAGIC_RAY_SPEED
    );

    this.magicRays.push(ray);

    this.time.delayedCall(MAGIC_RAY_LIFETIME, () => {
      if (ray.active) ray.destroy();
      this.magicRays = this.magicRays.filter((activeRay) => activeRay.active);
    });
  }

  private createGridGuide(): void {
    if (this.textures.exists(GRID_TEXTURE_KEY)) {
      this.textures.remove(GRID_TEXTURE_KEY);
    }

    const texture = this.textures.createCanvas(
      GRID_TEXTURE_KEY,
      WORLD_WIDTH,
      WORLD_HEIGHT
    );
    if (!texture) return;

    const context = texture.context;
    context.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Ayuda visual de diseño: las celdas transitables se marcan con un rojo
    // muy suave para distinguir la whitelist sin tapar el arte del escenario.
    for (const key of DESERT_WALKABLE_CELLS) {
      const [columnText, rowText] = key.split(':');
      const column = Number(columnText);
      const row = Number(rowText);
      if (!Number.isFinite(column) || !Number.isFinite(row)) continue;

      context.fillStyle = 'rgba(220, 55, 45, 0.28)';
      context.fillRect(
        (column - 1) * GRID_SIZE,
        (row - 1) * GRID_SIZE,
        GRID_SIZE,
        GRID_SIZE
      );
    }

    context.textBaseline = 'top';
    context.font = '7px Arial';

    for (let column = 0; column <= WORLD_COLUMNS; column += 1) {
      const x = column * GRID_SIZE + 0.5;
      context.beginPath();
      context.strokeStyle = column % 5 === 0
        ? 'rgba(255,244,180,0.62)'
        : 'rgba(255,255,255,0.28)';
      context.lineWidth = column % 5 === 0 ? 1.5 : 1;
      context.moveTo(x, 0);
      context.lineTo(x, WORLD_HEIGHT);
      context.stroke();
    }

    for (let row = 0; row <= WORLD_ROWS; row += 1) {
      const y = row * GRID_SIZE + 0.5;
      context.beginPath();
      context.strokeStyle = row % 5 === 0
        ? 'rgba(255,244,180,0.62)'
        : 'rgba(255,255,255,0.28)';
      context.lineWidth = row % 5 === 0 ? 1.5 : 1;
      context.moveTo(0, y);
      context.lineTo(WORLD_WIDTH, y);
      context.stroke();
    }

    for (let row = 1; row <= WORLD_ROWS; row += 1) {
      for (let column = 1; column <= WORLD_COLUMNS; column += 1) {
        const x = (column - 1) * GRID_SIZE + 2;
        const y = (row - 1) * GRID_SIZE + 2;
        const label = `C${String(column).padStart(2, '0')}/F${String(row).padStart(2, '0')}`;

        context.lineWidth = 2;
        context.strokeStyle = 'rgba(50,28,12,0.78)';
        context.strokeText(label, x, y);
        context.fillStyle = 'rgba(255,240,185,0.88)';
        context.fillText(label, x, y);
      }
    }

    texture.refresh();

    this.add.image(
      WORLD_WIDTH / 2,
      WORLD_HEIGHT / 2,
      GRID_TEXTURE_KEY
    )
      .setDepth(10000)
      .setAlpha(0.95);
  }
}
