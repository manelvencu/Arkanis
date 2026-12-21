import { createMagicTouchButton, bindMagicTouchFeedback } from '../magicTouchControls';
import { raisedTouchY } from '../touchControlLayout';
import { onTouchControlsHidden, registerTouchControl } from '../touchControlVisibility';
import * as Phaser from 'phaser';
import { characters, type CharacterId } from '../gameData';
import { getCharacterAssets, getCharacterDisplayScale, getCharacterTrainingActionAssets } from '../characterAssets';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import { setVillageEnergy } from '../villageProgress';
import { claimCoins, hasCoinClaim } from '../coinWallet';
import {
  TRAINING_SKILLS, TRAINING_WORLD, TRAINING_GROUND, TRAINING_START, TRAINING_CABINS,
  DEXTERITY_MARKERS, TRAINING_BRAMBLES, TRAINING_POTS, TRAINING_COINS, TRAINING_BLOCK,
  TRAINING_PLATE, TRAINING_GATE, TRAINING_REWARD, TRAINING_ARCH, TRAINING_LOG, TRAINING_LOG_DISPLAY,
  TRAINING_BLOCK_LANE, TRAINING_GATE_WALLS, TRAINING_FOOT_RADIUS, TRAINING_JUMP_MS,
  TRAINING_JUMP_SPEED, TRAINING_LOG_CLEARANCE, advanceDexterity, canExitTraining,
  clearedTrainingLog, insideTrainingRect, trainingDistance, trainingJumpHeight,
  type TrainingPoint, type TrainingRect, type TrainingSkill
} from '../trainingTrialLayout';

type Facing = 'down' | 'up' | 'side';
type Pot = { image: Phaser.GameObjects.Image; point: TrainingPoint; broken: boolean };
type Coin = { id: string; image: Phaser.GameObjects.Image | Phaser.GameObjects.Text; point: TrainingPoint; reward: boolean };
type Shot = { image: Phaser.GameObjects.Image; vx: number; vy: number; ttl: number };
type Jump = { start: TrainingPoint; direction: TrainingPoint; elapsed: number; overLog: boolean };

const SKILLS: Record<TrainingSkill, { name: string; color: number }> = {
  dexterity: { name: 'Destreza', color: 0x7be6ab },
  magic: { name: 'Magia', color: 0xc98dff },
  strength: { name: 'Fuerza', color: 0xffc36f },
  jump: { name: 'Salto', color: 0x8ddfff }
};
const ART = {
  ground: './assets/world/training-world-01.png',
  cabin: './assets/environment/cabin-stone-thatch-01.png',
  pot: './assets/environment/pot-intact-01.png',
  broken: './assets/environment/pot-broken-01.png',
  coin: './assets/environment/coin-gold-01.png',
  ray: './assets/effects/magic-ray-gold-01.png',
  brambles: './assets/training/ze-brambles.webp',
  marker: './assets/training/ze-waystone.webp',
  block: './assets/training/ze-block.webp',
  plate: './assets/training/ze-plate.webp',
  gate: './assets/training/ze-gate.webp',
  'gate-open': './assets/training/ze-gate-open.webp',
  log: './assets/training/ze-log.webp',
  arch: './assets/training/ze-arch.webp'
} as const;
type ArtKey = keyof typeof ART;
const art = (key: ArtKey) => `ze-art-${key}`;
const centered = (point: TrainingPoint, w: number, h: number): TrainingRect => ({
  x: point.x - w / 2, y: point.y - h / 2, w, h
});

const MOVE_SPEED = 190;
const STRENGTH_REWARD = 'training:strength-reward';
const LOG_FOOTPRINT = centered(TRAINING_LOG, TRAINING_LOG.w, TRAINING_LOG.h);
const ARCH_WIDTH = 138;
const ARCH_HEIGHT = 122;
const ARCH_RUNES = [
  { x: .23, y: .23 }, { x: .40, y: .14 }, { x: .58, y: .14 }, { x: .75, y: .23 }
] as const;

export class TrainingScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private player!: Phaser.GameObjects.Sprite;
  private shadow!: Phaser.GameObjects.Ellipse;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private ui!: PlayableUiController;
  private skills = new Set<TrainingSkill>();
  private energy = 100;
  private dexterityNext = 0;
  private potsDestroyed = 0;
  private coins: Coin[] = [];
  private pots: Pot[] = [];
  private shots: Shot[] = [];
  private solid: TrainingRect[] = [];
  private hazards: TrainingRect[] = [];
  private markerImages: { stone: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Ellipse }[] = [];
  private worldRunes: Phaser.GameObjects.Arc[] = [];
  private gate!: Phaser.GameObjects.Image;
  private plate!: Phaser.GameObjects.Image;
  private block!: Phaser.GameObjects.Image;
  private gateOpen = false;
  private jumping?: Jump;
  private wantsJump = false;
  private wantsTouchJump = false;
  private wantsShot = false;
  private facing: Facing = 'down';
  private direction = { x: 0, y: 1 };
  private shotAt = -1000;
  private hurtAt = -2000;
  private castUntil = 0;
  private freeze = false;
  private isExiting = false;
  private hint!: Phaser.GameObjects.Text;
  private notice = '';
  private noticeUntil = 0;

  constructor() { super('TrainingScene'); }

  init(data: { characterId?: CharacterId }): void {
    this.characterId = data.characterId ?? 'tiana';
    this.energy = 100;
    this.dexterityNext = this.potsDestroyed = 0;
    this.shotAt = -1000;
    this.hurtAt = -2000;
    this.castUntil = 0;
    this.facing = 'down';
    this.direction = { x: 0, y: 1 };
    this.skills = new Set();
    this.coins = []; this.pots = []; this.shots = [];
    this.solid = []; this.hazards = []; this.markerImages = []; this.worldRunes = [];
    this.jumping = undefined;
    this.gateOpen = this.wantsJump = this.wantsTouchJump = this.wantsShot = this.freeze = this.isExiting = false;
    this.notice = ''; this.noticeUntil = 0;
  }

  preload(): void {
    for (const [key, path] of Object.entries(ART)) this.load.image(art(key as ArtKey), path);
    for (const [key, path] of Object.entries(getCharacterAssets(this.characterId))) this.load.image(this.skin(key), path);
    for (const [key, path] of Object.entries(getCharacterTrainingActionAssets(this.characterId))) this.load.image(this.skin(key), path);
    preloadPlayableUiAssets(this);
  }

  create(): void {
    const { w, h } = TRAINING_WORLD;
    this.add.image(w / 2, h / 2, art('ground')).setDisplaySize(w, h).setDepth(0);
    this.createCourse();
    this.shadow = this.add.ellipse(TRAINING_START.x, TRAINING_START.y - 1, 25, 8, 0x342118, .44);
    this.player = this.add.sprite(TRAINING_START.x, TRAINING_START.y, this.skin('down'));
    this.pose('down');
    this.placePlayer();
    this.makeWalkAnimations();
    this.player.on(Phaser.Animations.Events.ANIMATION_UPDATE, () => {
      const size = 68 * getCharacterDisplayScale(this.characterId);
      this.player.setDisplaySize(size, size);
    });
    this.cameras.main.setBounds(0, 0, w, h).setZoom(2).startFollow(this.shadow, true, .12, .12);
    const character = characters.find(item => item.id === this.characterId) ?? characters[0];
    this.ui = createPlayableUi(this, this.characterId, character.name, this.energy);
    this.makeTrainingUi();
    const keyboard = this.input.keyboard!;
    this.cursors = keyboard.createCursorKeys();
    keyboard.addCapture([Phaser.Input.Keyboard.KeyCodes.SPACE, Phaser.Input.Keyboard.KeyCodes.SHIFT]);
    const queueJump = (event: KeyboardEvent): void => { if (!event.repeat) this.wantsJump = true; };
    const queueShot = (event: KeyboardEvent): void => { if (!event.repeat) this.wantsShot = true; };
    const tryResetBlock = (event: KeyboardEvent): void => { if (!event.repeat) this.resetBlockIfNearby(); };
    keyboard.on('keydown-SHIFT', queueJump);
    keyboard.on('keydown-SPACE', queueShot);
    keyboard.on('keydown-R', tryResetBlock);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard.off('keydown-SHIFT', queueJump);
      keyboard.off('keydown-SPACE', queueShot);
      keyboard.off('keydown-R', tryResetBlock);
    });
    this.events.on(Phaser.Scenes.Events.WAKE, this.clearControlInputs, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.WAKE, this.clearControlInputs, this));
    this.events.on('prepare-development-menu', this.syncEnergy, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.events.off('prepare-development-menu', this.syncEnergy, this));
    const retry=()=>{
      this.energy=100;
      this.jumping=undefined;
      this.player.setPosition(TRAINING_START.x,TRAINING_START.y).clearTint();
      this.hurtAt=this.time.now;
      this.input.keyboard?.resetKeys();
      this.clearControlInputs();
      this.placePlayer();
      this.ui.updateEnergy(100);
      this.syncEnergy();
    };
    this.events.on('adventure-retry',retry);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.events.off('adventure-retry',retry));
    this.refreshSkills();
    this.say('Campamento de aventureros · Gana cuatro runas para abrir el arco', 3700);
  }

  /** Cabin scenes wake this exact instance: all trials, coins and broken pots remain. */
  returnFromCabin(x: number): void {
    this.jumping = undefined;
    this.player.setPosition(x, 351).setFlipX(false);
    this.facing = 'down';
    this.direction = { x: 0, y: 1 };
    this.pose('down');
    this.placePlayer();
    this.clearControlInputs();
    this.freeze = false;
  }

  update(time: number, delta: number): void {
    if (this.freeze || this.isExiting) return;
    const ms = Phaser.Math.Clamp(delta, 0, 50);
    const input = {
      x: (this.cursors.right.isDown || this.ui.touchDirections.right ? 1 : 0) - (this.cursors.left.isDown || this.ui.touchDirections.left ? 1 : 0),
      y: (this.cursors.down.isDown || this.ui.touchDirections.down ? 1 : 0) - (this.cursors.up.isDown || this.ui.touchDirections.up ? 1 : 0)
    };
    const magnitude = Math.hypot(input.x, input.y);
    const moving = magnitude > 0;
    if (moving && !this.jumping) {
      this.direction = { x: input.x / magnitude, y: input.y / magnitude };
      this.face(this.direction);
    }
    if ((this.wantsJump || this.wantsTouchJump) && !this.jumping) {
      this.jumping = { start: this.feet(), direction: this.direction, elapsed: 0, overLog: false };
      this.player.anims.stop();
    }
    this.wantsJump = this.wantsTouchJump = false;
    let pushed = false;
    if (this.jumping) this.stepJump(ms);
    else if (moving) {
      pushed = this.move(this.direction, MOVE_SPEED * ms / 1000, 0, true);
    }
    this.placePlayer();
    this.renderPlayer(time, moving, pushed);
    const requested = this.ui.consumeShootRequest();
    if (!this.jumping && (requested || this.wantsShot) && time - this.shotAt >= 260) this.shoot(time);
    this.wantsShot = false;
    this.updateShots(ms);
    if (!this.jumping) {
      this.checkDexterity();
      this.checkCoins();
      this.checkBrambleDamage(time);
      if (this.freeze) return;
      if (input.y < 0 && this.checkEntrance()) return;
    }
    this.updateHint(time);
  }

  private clearControlInputs(): void {
    if (!this.ui) return;
    const directions = this.ui.touchDirections;
    directions.up = directions.down = directions.left = directions.right = false;
    this.wantsJump = this.wantsTouchJump = this.wantsShot = false;
    this.ui.consumeShootRequest();
  }

  private staticSprite(point: TrainingPoint, key: ArtKey, w: number, h: number, originY = 1): Phaser.GameObjects.Image {
    return this.add.image(point.x, point.y, art(key)).setOrigin(.5, originY).setDisplaySize(w, h).setDepth(20 + point.y);
  }

  private createCourse(): void {
    for (const cabin of TRAINING_CABINS) {
      this.staticSprite(cabin, 'cabin', 270, 205);
      this.solid.push({ x: cabin.x - 110, y: cabin.y - 87, w: 220, h: 87 });
    }
    for (const thorn of TRAINING_BRAMBLES) {
      this.staticSprite({ x: thorn.x, y: thorn.y + 13 }, 'brambles', 63, 40);
      this.hazards.push(centered(thorn, 51, 24));
    }
    for (const marker of DEXTERITY_MARKERS) {
      const glow = this.add.ellipse(marker.x, marker.y + 1, 39, 27, 0xf2d588, 0)
        .setDepth(11).setBlendMode(Phaser.BlendModes.ADD);
      const stone = this.add.image(marker.x, marker.y, art('marker'))
        .setDisplaySize(36, 27).setDepth(12);
      this.markerImages.push({ stone, glow });
    }
    for (const point of TRAINING_POTS) {
      const image = this.staticSprite(point, 'pot', 40, 43, .83);
      this.pots.push({ image, point, broken: false });
    }
    TRAINING_COINS.forEach((point, index) => this.addCoin(point, `training:coin-${index}`));
    for (const wall of TRAINING_GATE_WALLS) {
      this.staticSprite(wall, 'block', 34, 39, .78);
      this.solid.push(centered(wall, 30, 29));
    }
    this.plate = this.staticSprite(TRAINING_PLATE, 'plate', 65, 39, .55).setDepth(15);
    this.gate = this.staticSprite(TRAINING_GATE, 'gate', 137, 91, .82);
    // Posts remain solid after the panels open; the stone corral encloses the reward.
    this.solid.push(centered({ x: TRAINING_GATE.x - 59, y: TRAINING_GATE.y }, 18, 19));
    this.solid.push(centered({ x: TRAINING_GATE.x + 59, y: TRAINING_GATE.y }, 18, 19));
    this.block = this.staticSprite(TRAINING_BLOCK, 'block', 52, 60, .76);
    this.staticSprite(TRAINING_LOG, 'log', TRAINING_LOG_DISPLAY.w, TRAINING_LOG_DISPLAY.h, .72);
    this.staticSprite(TRAINING_ARCH, 'arch', ARCH_WIDTH, ARCH_HEIGHT);
    this.solid.push(centered({ x: TRAINING_ARCH.x - 51, y: TRAINING_ARCH.y - 10 }, 27, 24));
    this.solid.push(centered({ x: TRAINING_ARCH.x + 51, y: TRAINING_ARCH.y - 10 }, 27, 24));
    ARCH_RUNES.forEach((point, index) => {
      const x = TRAINING_ARCH.x - ARCH_WIDTH / 2 + ARCH_WIDTH * point.x;
      const y = TRAINING_ARCH.y - ARCH_HEIGHT + ARCH_HEIGHT * point.y;
      const rune = this.add.circle(x, y, 4, SKILLS[TRAINING_SKILLS[index]].color, 0)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(26 + TRAINING_ARCH.y);
      this.worldRunes.push(rune);
    });
  }

  private makeTrainingUi(): void {
    const jump = createMagicTouchButton(this, 1543, raisedTouchY(871), 116, 'jump')
      .setScrollFactor(0).setDepth(1200);
    bindMagicTouchFeedback(jump, 'jump');
    jump.on('pointerdown', () => { this.wantsTouchJump = true; });
    onTouchControlsHidden(this, () => { this.wantsTouchJump = false; });
    const label = this.add.text(1543, raisedTouchY(944), 'SALTO', { fontFamily: 'Arial', fontSize: '22px', color: '#fff3d4', fontStyle: 'bold', stroke: '#211821', strokeThickness: 5 })
      .setOrigin(.5).setScrollFactor(0).setDepth(1201);
    registerTouchControl(label);
    this.hint = this.add.text(960, 1002, '', {
      fontFamily: 'Georgia, serif', fontSize: '30px', color: '#fff2d6', align: 'center',
      backgroundColor: '#342818e8', padding: { x: 21, y: 9 }, wordWrap: { width: 1060 }
    }).setOrigin(.5).setScrollFactor(0).setDepth(1220);
    // Reset remains accessible on touch; walking a block into a corner never deadlocks the trial.
    const reset = this.add.text(1435, 973, 'Recolocar bloque · R', {
      fontFamily: 'Arial', fontSize: '19px', color: '#ffe6ad', backgroundColor: '#35291ce8', padding: { x: 11, y: 7 }
    }).setOrigin(1, .5).setScrollFactor(0).setDepth(1210).setInteractive({ useHandCursor: true });
    reset.on('pointerdown', () => this.resetBlockIfNearby());
    reset.setVisible(false);
    this.resetButton = reset;
    for (const item of [jump, label, this.hint, reset]) this.ui.showOnUiCamera(item);
  }

  private resetButton!: Phaser.GameObjects.Text;
  private skin(key: string): string { return `ze-player-${this.characterId}-${key}`; }
  private feet(): TrainingPoint { return { x: this.player.x, y: this.player.y }; }

  private pose(key: string): void {
    const size = 68 * getCharacterDisplayScale(this.characterId);
    this.player.setTexture(this.skin(key)).setDisplaySize(size, size);
  }

  private makeWalkAnimations(): void {
    for (const facing of ['down', 'up', 'side'] as const) {
      const key = this.skin(`walk-${facing}`);
      if (this.anims.exists(key)) continue;
      this.anims.create({ key, frames: [`${facing}1`, facing, `${facing}2`, facing].map(pose => ({ key: this.skin(pose) })),
        frameRate: facing === 'side' ? 8 : 7, repeat: -1 });
    }
  }

  private face(vector: TrainingPoint): void {
    this.facing = Math.abs(vector.x) > Math.abs(vector.y) ? 'side' : vector.y < 0 ? 'up' : 'down';
    this.player.setFlipX(this.facing === 'side' && vector.x < 0);
  }

  private placePlayer(): void {
    const height = this.jumping ? trainingJumpHeight(this.jumping.elapsed) : 0;
    const aboveLog = height >= TRAINING_LOG_CLEARANCE && insideTrainingRect(this.feet(), LOG_FOOTPRINT, 13);
    this.player.setOrigin(.5, .94 + height / this.player.displayHeight)
      .setDepth(20 + (aboveLog ? Math.max(this.player.y, TRAINING_LOG.y) + 1 : this.player.y));
    // Keep feet and depth in the same x/y plane during a jump; only the sprite rises.
    const factor = 1 - height / 150;
    this.shadow.setPosition(this.player.x, this.player.y - 1).setScale(factor)
      .setAlpha(.90 - height / 100).setDepth(19 + this.player.y);
  }

  private renderPlayer(time: number, moving: boolean, pushed: boolean): void {
    if (this.jumping || pushed || time < this.castUntil || !moving) {
      this.player.anims.stop();
      const action = this.jumping ? `jump-${this.facing}`
        : pushed ? `push-${this.facing}-0${Math.floor(time / 155) % 2 + 1}` : this.facing;
      this.pose(this.textures.exists(this.skin(action)) ? action : this.facing);
    } else {
      this.player.anims.play(this.skin(`walk-${this.facing}`), true);
    }
  }

  private move(direction: TrainingPoint, distance: number, height: number, canPush: boolean): boolean {
    let pushed = false;
    const steps = Math.max(1, Math.ceil(distance / 3));
    const dx = direction.x * distance / steps, dy = direction.y * distance / steps;
    for (let step = 0; step < steps; step++) {
      if (dx) pushed = this.moveAxis(dx, 0, height, canPush) || pushed;
      if (dy) pushed = this.moveAxis(0, dy, height, canPush) || pushed;
    }
    return pushed;
  }

  private moveAxis(dx: number, dy: number, height: number, canPush: boolean): boolean {
    const next = { x: this.player.x + dx, y: this.player.y + dy };
    const r = TRAINING_FOOT_RADIUS;
    if (!insideTrainingRect(next, TRAINING_GROUND, -r)
      || this.solid.some(rect => insideTrainingRect(next, rect, r))
      || this.pots.some(pot => !pot.broken && insideTrainingRect(next, centered(pot.point, 31, 25), r))
      || !this.gateOpen && insideTrainingRect(next, centered(TRAINING_GATE, 117, 18), r)
      || !canExitTraining(this.skills) && insideTrainingRect(next, centered({ x: TRAINING_ARCH.x, y: TRAINING_ARCH.y - 10 }, 76, 19), r)
      || height < TRAINING_LOG_CLEARANCE && insideTrainingRect(next, LOG_FOOTPRINT, r)) return false;
    if (insideTrainingRect(next, centered(this.block, 40, 23), r)) {
      if (!canPush || this.gateOpen || !this.pushBlock(dx, dy)) return false;
      this.player.setPosition(this.player.x + dx * .70, this.player.y + dy * .70);
      return true;
    }
    this.player.setPosition(next.x, next.y);
    return false;
  }

  private pushBlock(dx: number, dy: number): boolean {
    const next = { x: this.block.x + dx * .70, y: this.block.y + dy * .70 };
    if (!insideTrainingRect(next, TRAINING_BLOCK_LANE)) return false;
    this.block.setPosition(next.x, next.y).setDepth(20 + next.y);
    // Unlocks once and remains open; strength is awarded by collecting the reward behind the gate.
    if (trainingDistance(next, TRAINING_PLATE) <= 12) {
      this.gateOpen = true;
      this.block.setPosition(TRAINING_PLATE.x, TRAINING_PLATE.y).setDepth(20 + TRAINING_PLATE.y);
      this.plate.setTint(0xb9ffd2);
      this.gate.setTexture(art('gate-open')).setDisplaySize(137, 91);
      this.addCoin(TRAINING_REWARD, STRENGTH_REWARD, true);
      this.say('¡La placa ha abierto la verja! Recoge la recompensa.', 2850);
    }
    return true;
  }

  private resetBlockIfNearby(): void {
    if (this.freeze || this.isExiting || this.gateOpen || trainingDistance(this.feet(), TRAINING_BLOCK) > 172) return;
    if (trainingDistance(this.feet(), TRAINING_BLOCK) < 38) {
      this.say('Sepárate del lugar inicial para recolocar el bloque.', 2000);
      return;
    }
    this.block.setPosition(TRAINING_BLOCK.x, TRAINING_BLOCK.y).setDepth(20 + TRAINING_BLOCK.y);
    this.say('Bloque recolocado.', 1500);
  }

  private stepJump(ms: number): void {
    const jump = this.jumping!;
    const dt = Math.min(ms, TRAINING_JUMP_MS - jump.elapsed);
    const high = trainingJumpHeight(jump.elapsed + dt / 2);
    this.move(jump.direction, TRAINING_JUMP_SPEED * dt / 1000, high, false);
    jump.elapsed += dt;
    if (high >= TRAINING_LOG_CLEARANCE && insideTrainingRect(this.feet(), LOG_FOOTPRINT)) jump.overLog = true;
    if (jump.elapsed < TRAINING_JUMP_MS) return;
    this.jumping = undefined;
    if (insideTrainingRect(this.feet(), LOG_FOOTPRINT, TRAINING_FOOT_RADIUS)) {
      this.player.setPosition(jump.start.x, jump.start.y);
      this.say('Coge un poco más de carrerilla para cruzar el tronco.', 1700);
    } else if (clearedTrainingLog(jump.start, this.feet(), jump.overLog)) {
      this.complete('jump');
    }
  }

  private shoot(time: number): void {
    this.shotAt = time;
    this.castUntil = time + 160;
    const v = this.direction;
    const image = this.add.image(this.player.x + v.x * 17, this.player.y - 16 + v.y * 17, art('ray'))
      .setDisplaySize(64, 24).setRotation(Math.atan2(v.y, v.x)).setDepth(900);
    this.ui.ignoreWorldObject(image);
    this.shots.push({ image, vx: v.x * 450, vy: v.y * 450, ttl: 900 });
    // The projectile's logical ground point stays beneath the visual ray.
  }

  private updateShots(ms: number): void {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const shot = this.shots[i];
      shot.ttl -= ms;
      let remove = shot.ttl <= 0;
      const distance = Math.hypot(shot.vx, shot.vy) * ms / 1000;
      const steps = Math.max(1, Math.ceil(distance / 6));
      for (let step = 0; step < steps && !remove; step++) {
        shot.image.x += shot.vx * ms / 1000 / steps;
        shot.image.y += shot.vy * ms / 1000 / steps;
        const point = { x: shot.image.x, y: shot.image.y + 16 };
        if (this.solid.some(rect => insideTrainingRect(point, rect, 4))
          || !this.gateOpen && insideTrainingRect(point, centered(TRAINING_GATE, 117, 18), 4)) {
          remove = true;
          break;
        }
        const hit = this.pots.find(pot => !pot.broken && insideTrainingRect(point, centered(pot.point, 35, 29), 5));
        if (hit) {
          this.breakPot(hit);
          remove = true;
        }
      }
      if (!remove) continue;
      shot.image.destroy();
      this.shots.splice(i, 1);
    }
  }

  private breakPot(pot: Pot): void {
    pot.broken = true;
    pot.image.setTexture(art('broken')).setDisplaySize(42, 34);
    this.potsDestroyed++;
    this.tweens.add({ targets: pot.image, alpha: 0, duration: 450, delay: 430, onComplete: () => pot.image.destroy() });
    if (this.potsDestroyed === TRAINING_POTS.length) this.complete('magic');
  }

  private checkDexterity(): void {
    if (this.skills.has('dexterity')) return;
    const next = advanceDexterity(this.feet(), this.dexterityNext);
    if (next === this.dexterityNext) return;
    this.dexterityNext = next;
    this.refreshMarkers();
    if (next === DEXTERITY_MARKERS.length) this.complete('dexterity');
  }

  private refreshMarkers(): void {
    this.markerImages.forEach((marker, index) => {
      const current = index === this.dexterityNext;
      const done = index < this.dexterityNext;
      marker.stone.setTint(done ? 0x9fe0b0 : current ? 0xffe6a1 : 0x81796a);
      marker.glow.setFillStyle(done ? 0x70edab : 0xffd66c, done ? .28 : current ? .65 : 0)
        .setStrokeStyle(current ? 2 : 0, 0xffe9ae, current ? .85 : 0);
    });
  }

  private addCoin(point: TrainingPoint, id: string, reward = false): void {
    const claimed = hasCoinClaim(id);
    if (claimed && !reward) return;
    // On a retry the strength rune can be earned again, but its gold cannot.
    const image = claimed
      ? this.add.text(point.x, point.y, '✦', {
        fontFamily: 'Georgia, serif', fontSize: '29px', color: '#ffc36f',
        stroke: '#5e3616', strokeThickness: 3
      }).setOrigin(.5, .72).setDepth(20 + point.y)
      : this.staticSprite(point, 'coin', reward ? 32 : 22, reward ? 32 : 22, .72);
    if (reward) this.ui.ignoreWorldObject(image);
    this.tweens.add({ targets: image, y: point.y - 4, duration: 720, yoyo: true, repeat: -1 });
    this.coins.push({ id, image, point, reward });
  }

  private checkCoins(): void {
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const coin = this.coins[i];
      if (trainingDistance(this.feet(), coin.point) > 18) continue;
      coin.image.destroy();
      this.coins.splice(i, 1);
      if (claimCoins(coin.id, 1)) this.ui.pulseCoins();
      if (coin.reward && this.gateOpen) this.complete('strength');
    }
  }

  private checkBrambleDamage(time: number): void {
    if (time - this.hurtAt < 1200 || !this.hazards.some(rect => insideTrainingRect(this.feet(), rect, 4))) return;
    this.hurtAt = time;
    this.energy = Math.max(0, this.energy - 20);
    this.ui.updateEnergy(this.energy);
    this.cameras.main.shake(160, .005);
    this.player.setTint(0xff5d46);
    this.time.delayedCall(180, () => this.player.clearTint());
    if (this.energy > 0) return;
    this.player.anims.stop();
    this.scene.launch('GameOverScene', { characterId: this.characterId });
    this.scene.pause();
  }

  private complete(skill: TrainingSkill): void {
    if (this.skills.has(skill)) return;
    this.skills.add(skill);
    this.refreshSkills();
    this.say(canExitTraining(this.skills) ? 'Las cuatro runas brillan. Cruza el arco hacia La Aldea.'
      : `Runa de ${SKILLS[skill].name.toLowerCase()} ganada · ${this.skills.size}/4`, 3300);
  }

  private refreshSkills(): void {
    this.refreshMarkers();
    this.worldRunes.forEach((rune, index) => {
      if (!this.skills.has(TRAINING_SKILLS[index]) || rune.fillAlpha > 0) return;
      rune.setFillStyle(SKILLS[TRAINING_SKILLS[index]].color, .86);
      rune.setStrokeStyle(2, 0xffefd0, .8);
      this.tweens.add({ targets: rune, scale: 1.45, alpha: .58, duration: 700, yoyo: true, repeat: -1 });
    });
    this.ui.updateStatus(`ENTRENAMIENTO · Runas ${this.skills.size}/4`);
  }

  private updateHint(time: number): void {
    const p = this.feet();
    const nearBlock = trainingDistance(p, TRAINING_BLOCK) <= 172 && !this.gateOpen;
    this.resetButton.setVisible(nearBlock && !this.skills.has('strength'));
    let text = this.noticeUntil > time ? this.notice : '';
    if (!text && trainingDistance(p, TRAINING_ARCH) <= 125) {
      const missing = TRAINING_SKILLS.filter(skill => !this.skills.has(skill)).map(skill => SKILLS[skill].name);
      text = missing.length ? `Runas pendientes: ${missing.join(' · ')}` : 'Arco abierto · Sigue hacia arriba';
    } else if (!text && nearBlock) text = 'Empuja el bloque sobre la placa';
    else if (!text && trainingDistance(p, TRAINING_LOG) <= 135 && !this.skills.has('jump')) text = 'Cruza el tronco de un salto · Shift o ↑ SALTO';
    else if (!text && p.x >= 502 && p.x <= 817 && p.y >= 495 && !this.skills.has('magic'))
      text = `Rompe las vasijas con el rayo · Espacio o ✦ · ${this.potsDestroyed}/${TRAINING_POTS.length}`;
    else if (!text && p.x <= 498 && p.y >= 375 && !this.skills.has('dexterity'))
      text = `Sigue las piedras iluminadas y esquiva las zarzas · ${this.dexterityNext}/${DEXTERITY_MARKERS.length}`;
    if (this.hint.text !== text) this.hint.setText(text).setVisible(Boolean(text));
  }

  private say(message: string, duration: number): void {
    this.notice = message;
    this.noticeUntil = this.time.now + duration;
  }

  private syncEnergy(): void {
    setVillageEnergy(this.energy);
    this.registry.set('arkanis.player.energy', this.energy);
  }

  private checkEntrance(): boolean {
    const p = this.feet();
    if (canExitTraining(this.skills) && Math.abs(p.x - TRAINING_ARCH.x) <= 27 && p.y <= TRAINING_ARCH.y - 13 && p.y >= 310) {
      this.isExiting = true;
      this.player.anims.stop();
      this.syncEnergy();
      this.cameras.main.fadeOut(620, 3, 2, 8);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('WorldMapScene', {
        characterId: this.characterId, energy: this.energy
      }));
      return true;
    }
    const cabin = TRAINING_CABINS.find(candidate => Math.abs(candidate.x - p.x) <= 19 && p.y >= candidate.y + 8 && p.y <= candidate.y + 21);
    if (!cabin) return false;
    this.freeze = true;
    this.player.anims.stop();
    this.clearControlInputs();
    this.cameras.main.fadeOut(240, 18, 12, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.launch(cabin.scene, { characterId: this.characterId });
      this.scene.sleep();
    });
    return true;
  }
}
