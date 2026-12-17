import * as Phaser from 'phaser';
import { TrainingScene } from './scenes/TrainingScene';

import type { CharacterId } from './gameData';
import { getCharacterTrainingAssets } from './characterAssets';

const PLAYER_DISPLAY_WIDTH = 68;
const PLAYER_DISPLAY_HEIGHT = 68;
const PLAYER_BODY_WORLD_WIDTH = 36;
const PLAYER_BODY_WORLD_HEIGHT = 28;
const PLAYER_BODY_BOTTOM_MARGIN = 4;

type Facing = 'down' | 'up' | 'side';

type TrainingPrototype = {
  __lupeCharacterRefinementInstalled?: boolean;
  preload: (this: TrainingScene) => void;
  createPlayer: (this: TrainingScene, placeholderColor: number) => void;
  update: (this: TrainingScene, time: number) => void;
  playCastAnimation: (this: TrainingScene) => void;
};

type TrainingRuntime = {
  characterId: CharacterId;
  player: Phaser.Physics.Arcade.Sprite;
  facing: Facing;
  isCasting: boolean;
};

export function installLupeCharacterRefinement(): void {
  const prototype = TrainingScene.prototype as unknown as TrainingPrototype;
  if (prototype.__lupeCharacterRefinementInstalled) return;

  const originalPreload = prototype.preload;
  const originalCreatePlayer = prototype.createPlayer;
  const originalUpdate = prototype.update;
  const originalPlayCastAnimation = prototype.playCastAnimation;
  prototype.__lupeCharacterRefinementInstalled = true;

  prototype.preload = function preloadWithCharacter(this: TrainingScene): void {
    originalPreload.call(this);
    const runtime = this as unknown as TrainingRuntime;
    if (runtime.characterId === 'tiana') return;

    Object.entries(getCharacterTrainingAssets(runtime.characterId)).forEach(([key, path]) => {
      this.load.image(`${runtime.characterId}-${key}`, path);
    });
  };

  prototype.createPlayer = function createPlayerWithCharacter(
    this: TrainingScene,
    placeholderColor: number
  ): void {
    const runtime = this as unknown as TrainingRuntime;
    if (runtime.characterId === 'tiana') {
      originalCreatePlayer.call(this, placeholderColor);
      return;
    }

    // Conservamos el punto de aparición y el flujo base de TrainingScene,
    // sustituyendo la representación provisional por el personaje seleccionado.
    originalCreatePlayer.call(this, placeholderColor);
    const spawnX = runtime.player.x;
    const spawnY = runtime.player.y;
    runtime.player.destroy();

    createCharacterAnimations(this, runtime.characterId);
    runtime.player = this.physics.add.sprite(spawnX, spawnY, `${runtime.characterId}-idle-down`);
    runtime.player
      .setDisplaySize(PLAYER_DISPLAY_WIDTH, PLAYER_DISPLAY_HEIGHT)
      .setCollideWorldBounds(true)
      .setDepth(50);

    configureCharacterBody(runtime.player);
    runtime.player.on(Phaser.Animations.Events.ANIMATION_UPDATE, () => {
      configureCharacterBody(runtime.player);
    });
  };

  prototype.playCastAnimation = function playCastAnimationWithCharacter(this: TrainingScene): void {
    const runtime = this as unknown as TrainingRuntime;
    if (runtime.characterId === 'tiana') {
      originalPlayCastAnimation.call(this);
      return;
    }

    runtime.isCasting = true;
    runtime.player.anims.play(`${runtime.characterId}-cast-${runtime.facing}`, true);
    runtime.player.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      runtime.isCasting = false;
    });
  };

  prototype.update = function updateWithCharacter(this: TrainingScene, time: number): void {
    originalUpdate.call(this, time);

    const runtime = this as unknown as TrainingRuntime;
    if (runtime.characterId === 'tiana' || runtime.isCasting) return;

    const body = runtime.player.body as Phaser.Physics.Arcade.Body;
    const isMoving = Math.abs(body.velocity.x) > 0.1 || Math.abs(body.velocity.y) > 0.1;

    if (isMoving) {
      runtime.player.anims.play(`${runtime.characterId}-walk-${runtime.facing}`, true);
      return;
    }

    runtime.player.anims.stop();
    const idleTexture = runtime.facing === 'down'
      ? `${runtime.characterId}-idle-down`
      : runtime.facing === 'side'
        ? `${runtime.characterId}-idle-right`
        : `${runtime.characterId}-idle-up`;

    runtime.player.setTexture(idleTexture);
    configureCharacterBody(runtime.player);
  };
}

function createCharacterAnimations(scene: Phaser.Scene, characterId: CharacterId): void {
  const create = (key: string, textureKeys: string[], frameRate: number, repeat: number): void => {
    if (scene.anims.exists(key)) return;
    scene.anims.create({
      key,
      frames: textureKeys.map((textureKey) => ({ key: textureKey })),
      frameRate,
      repeat
    });
  };

  create(`${characterId}-walk-down`, [`${characterId}-walk-down-01`, `${characterId}-walk-down-02`], 6, -1);
  create(
    `${characterId}-walk-side`,
    [`${characterId}-walk-right-01`, `${characterId}-idle-right`, `${characterId}-walk-right-02`, `${characterId}-idle-right`],
    8,
    -1
  );
  create(`${characterId}-walk-up`, [`${characterId}-walk-up-01`, `${characterId}-walk-up-02`], 6, -1);

  // Hasta disponer de poses de disparo específicas, el rayo reutiliza el idle
  // de la dirección actual, igual que en la integración inicial de Tiana.
  create(`${characterId}-cast-down`, [`${characterId}-idle-down`], 14, 0);
  create(`${characterId}-cast-side`, [`${characterId}-idle-right`], 14, 0);
  create(`${characterId}-cast-up`, [`${characterId}-idle-up`], 14, 0);
}

function configureCharacterBody(player: Phaser.Physics.Arcade.Sprite): void {
  const body = player.body as Phaser.Physics.Arcade.Body;
  const scaleX = Math.abs(player.scaleX) || 1;
  const scaleY = Math.abs(player.scaleY) || 1;

  const bodyWidth = PLAYER_BODY_WORLD_WIDTH / scaleX;
  const bodyHeight = PLAYER_BODY_WORLD_HEIGHT / scaleY;
  const offsetX = ((PLAYER_DISPLAY_WIDTH - PLAYER_BODY_WORLD_WIDTH) / 2) / scaleX;
  const offsetY = (
    PLAYER_DISPLAY_HEIGHT
    - PLAYER_BODY_WORLD_HEIGHT
    - PLAYER_BODY_BOTTOM_MARGIN
  ) / scaleY;

  body.setSize(bodyWidth, bodyHeight, false);
  body.setOffset(offsetX, offsetY);
}
