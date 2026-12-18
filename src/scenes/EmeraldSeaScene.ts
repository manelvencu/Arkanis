import { getCharacterAssets } from '../characterAssets';
import * as Phaser from 'phaser';
import { characters, type CharacterId } from '../gameData';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import { getVillageProgress } from '../villageProgress';

interface EmeraldSeaSceneData {
  characterId?: CharacterId;
}

const WORLD_WIDTH = 2880;
const WORLD_HEIGHT = 704;
const PLAYER_SIZE = 64;
const PLAYER_SPEED = 180;

export class EmeraldSeaScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private ui!: PlayableUiController;

  constructor() {
    super('EmeraldSeaScene');
  }

  init(data: EmeraldSeaSceneData): void {
    this.characterId = data.characterId ?? 'tiana';
  }

  preload(): void {
    preloadPlayableUiAssets(this);
    this.load.image(
      `emerald-sea-player-${this.characterId}`,
      getCharacterAssets(this.characterId).down
    );
  }

  create(): void {
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.setBackgroundColor('#2d8f86');

    const sea = this.add.graphics();
    sea.fillStyle(0x2d8f86, 1);
    sea.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    for (let y = 60; y < WORLD_HEIGHT; y += 72) {
      sea.lineStyle(3, 0x8ad6c8, 0.18);
      sea.beginPath();
      sea.moveTo(0, y);
      sea.lineTo(WORLD_WIDTH, y);
      sea.strokePath();
    }

    this.add.text(
      WORLD_WIDTH / 2,
      105,
      'EL MAR ESMERALDA',
      {
        fontFamily: 'Arial',
        fontSize: '42px',
        color: '#eafff9',
        fontStyle: 'bold',
        stroke: '#15534f',
        strokeThickness: 7
      }
    )
      .setOrigin(0.5)
      .setDepth(20);

    this.add.text(
      WORLD_WIDTH / 2,
      160,
      'NUEVO MUNDO · EN DESARROLLO',
      {
        fontFamily: 'Arial',
        fontSize: '18px',
        color: '#d8fff7',
        backgroundColor: 'rgba(12, 63, 60, 0.55)',
        padding: { x: 10, y: 6 }
      }
    )
      .setOrigin(0.5)
      .setDepth(20);

    this.player = this.physics.add.sprite(
      160,
      WORLD_HEIGHT / 2,
      `emerald-sea-player-${this.characterId}`
    );

    this.player
      .setDisplaySize(PLAYER_SIZE, PLAYER_SIZE)
      .setDepth(50)
      .setCollideWorldBounds(true);

    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(28, 24).setOffset(18, 36);

    this.cursors = this.input.keyboard!.createCursorKeys();

    this.cameras.main.setZoom(2);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.fadeIn(500, 20, 80, 72);

    const progress = getVillageProgress();
    const name = characters.find(character => character.id === this.characterId)?.name ?? characters[0].name;
    this.ui = createPlayableUi(this, this.characterId, name, progress.energy, { carpetOwned: false });
    this.ui.updateStatus('EL MAR ESMERALDA');
  }

  update(): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0);

    let x = 0;
    let y = 0;

    if (this.cursors.left.isDown || this.ui.touchDirections.left) x -= 1;
    if (this.cursors.right.isDown || this.ui.touchDirections.right) x += 1;
    if (this.cursors.up.isDown || this.ui.touchDirections.up) y -= 1;
    if (this.cursors.down.isDown || this.ui.touchDirections.down) y += 1;

    if (x === 0 && y === 0) return;

    const direction = new Phaser.Math.Vector2(x, y).normalize();
    body.setVelocity(
      direction.x * PLAYER_SPEED,
      direction.y * PLAYER_SPEED
    );
  }
}
