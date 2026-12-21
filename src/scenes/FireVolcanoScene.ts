import { createAdventureLivesBadge, preloadAdventureHeart } from '../adventureLifeArt';
import { addJewelShard, preloadJewelShard } from '../jewelShardArt';
import { createMagicTouchButton, preloadMagicTouchControls, bindMagicTouchFeedback, type MagicTouchKind } from '../magicTouchControls';
import { raisedTouchY } from '../touchControlLayout';
import { onTouchControlsHidden } from '../touchControlVisibility';
import * as Phaser from 'phaser';
import { createCoinBadge, preloadCoinIcon } from '../coinWalletHud';
import { getCharacterPlatformAssets, getCharacterDisplayScale } from '../characterAssets';
import { type CharacterId } from '../gameData';
import { getVillageProgress, setVillageEnergy } from '../villageProgress';
import {
  createVolcanoState, retryVolcanoAtCheckpoint, advanceVolcano, volcanoVentState, volcanoSection, volcanoLiftSolid, volcanoFireLaneX, VOLCANO_WIDTH, VOLCANO_HEIGHT, VOLCANO_LAVA_Y,
  VOLCANO_FLOORS, VOLCANO_STONES, VOLCANO_CRATE, VOLCANO_GATE, VOLCANO_CHECKPOINTS,
  VOLCANO_PLATE, VOLCANO_JEWEL, VOLCANO_VENTS, VOLCANO_SECTIONS, VOLCANO_LIFTS, VOLCANO_COVERS, VOLCANO_FIRE_LANES,
  type VolcanoSolid, type VolcanoState
} from '../fireVolcanoCourse';

const BACKDROP = 'fire-volcano-cavern';
const BASALT = 'fire-volcano-basalt';
const MAGMA = 'fire-volcano-magma';
const TOTEM = 'fire-volcano-totem';
const TOTEM_GLYPH = 'fire-volcano-totem-glyph';
const MECHANISMS = {
  rail: 'guide-rail', block: 'push-block', plate: 'pressure-plate',
  closed: 'gate-closed', open: 'gate-open'
} as const;
const mechanismTexture = (part: keyof typeof MECHANISMS): string => `fire-volcano-${MECHANISMS[part]}`;
type Pose = keyof ReturnType<typeof getCharacterPlatformAssets>;
const textureKey = (character: CharacterId, pose: Pose): string => `volcano-${character}-${pose}`;
const chapterLabel = (x: number): string => {
  const section = volcanoSection(x);
  const number = ['I', 'II', 'III', 'IV', 'V', 'VI'][VOLCANO_SECTIONS.indexOf(section)];
  return number ? `${number} · ${section.title}` : section.title;
};
const PAL = {
  cream: '#fff2db', muted: '#cfb39c', amber: '#ffc575',
  ember: '#ff8661'
} as const;

export class FireVolcanoScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private state!: VolcanoState;
  private avatar!: Phaser.GameObjects.Image;
  private background!: Phaser.GameObjects.TileSprite;
  private dynamic!: Phaser.GameObjects.Graphics;
  private crate!: Phaser.GameObjects.Image;
  private gate!: Phaser.GameObjects.Image;
  private plate!: Phaser.GameObjects.Image;
  private lifts: Phaser.GameObjects.TileSprite[] = [];
  private covers: Phaser.GameObjects.TileSprite[] = [];
  private magma!: Phaser.GameObjects.TileSprite;
  private jewel!: Phaser.GameObjects.Image;
  private mainCamera!: Phaser.Cameras.Scene2D.Camera;
  private cameraX = 480;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private leftKey!: Phaser.Input.Keyboard.Key;
  private rightKey!: Phaser.Input.Keyboard.Key;
  private jumpKey!: Phaser.Input.Keyboard.Key;
  private exitKey!: Phaser.Input.Keyboard.Key;
  private touchL = new Set<number>();
  private touchR = new Set<number>();
  private touchJump = false;
  private left = false;
  private owned = false;
  private chapterText!: Phaser.GameObjects.Text;
  private totems: { stone: Phaser.GameObjects.Image; rune: Phaser.GameObjects.Image }[] = [];
  private heartIcons: Phaser.GameObjects.Text[] = [];
  private trailIcons: Phaser.GameObjects.Arc[] = [];
  private lastHit = 0;
  private lastCheckpoint = 0;
  private lastGateOpen = false;
  private pose?: Pose;

  constructor() {
    super('FireVolcanoScene');
  }

  init(data?: { characterId?: CharacterId }): void {
    this.characterId = data?.characterId ?? 'tiana';
    this.state = createVolcanoState();
    this.cameraX = 480;
    this.left = false;
    this.touchL.clear();
    this.touchR.clear();
    this.touchJump = false;
    this.heartIcons = [];
    this.trailIcons = [];
    this.lastHit = this.lastCheckpoint = 0;
    this.lastGateOpen = false;
    this.totems = [];
    this.lifts = [];
    this.covers = [];
    this.pose = undefined;
    this.owned = getVillageProgress().fireFragmentObtained;
  }

  preload(): void {
    preloadMagicTouchControls(this);
    preloadAdventureHeart(this);
    preloadCoinIcon(this);
    if (!this.textures.exists(BACKDROP))
      this.load.image(BACKDROP, './assets/world/fire-lands/volcano/cavern.webp');
    if (!this.textures.exists(BASALT))
      this.load.image(BASALT, './assets/world/fire-lands/volcano/basalt.webp');
    if (!this.textures.exists(MAGMA))
      this.load.image(MAGMA, './assets/world/fire-lands/volcano/magma.webp');
    if (!this.textures.exists(TOTEM))
      this.load.image(TOTEM, './assets/world/fire-lands/volcano/checkpoint-totem.webp');
    if (!this.textures.exists(TOTEM_GLYPH))
      this.load.image(TOTEM_GLYPH, './assets/world/fire-lands/volcano/checkpoint-rune.webp');
    for (const part of Object.keys(MECHANISMS) as (keyof typeof MECHANISMS)[]) {
      const key = mechanismTexture(part);
      if (!this.textures.exists(key)) this.load.image(key, `./assets/world/fire-lands/volcano/${MECHANISMS[part]}.webp`);
    }
    preloadJewelShard(this, 'fire');
    for (const [pose, path] of Object.entries(getCharacterPlatformAssets(this.characterId))) {
      const key = textureKey(this.characterId, pose as Pose);
      if (!this.textures.exists(key)) this.load.image(key, path);
    }
  }

  create(): void {
    const { width, height } = this.scale;
    this.mainCamera = this.cameras.main;
    this.mainCamera.setBackgroundColor('#15101b');
    this.mainCamera.setZoom(width / 960);
    this.mainCamera.centerOn(this.cameraX, VOLCANO_HEIGHT / 2);
    this.background = this.add.tileSprite(this.cameraX, VOLCANO_HEIGHT / 2, 960, 540, BACKDROP)
      .setTileScale(0.675, 0.675).setTint(0xdbc2bf).setDepth(-10);
    for (const slab of VOLCANO_FLOORS) {
      this.add.tileSprite(slab.x, slab.y, slab.w, slab.h, BASALT).setOrigin(0)
        .setDepth(1).setTileScale(0.52).setTilePosition((slab.x * 0.63) % 161, 13).setTint(0xdac6c8);
    }
    for (const rock of VOLCANO_STONES) {
      this.add.tileSprite(rock.x, rock.y, rock.w, rock.h, BASALT).setOrigin(0)
        .setDepth(1).setTileScale(0.42).setTilePosition((rock.x * 0.91) % 183, 41).setTint(0xd9bbc0);
    }
    const fixed = this.add.graphics().setDepth(2);
    this.drawTerrain(fixed);
    this.magma = this.add.tileSprite(0, VOLCANO_LAVA_Y - 1, 1000, 61, MAGMA)
      .setOrigin(0).setDepth(3).setTileScale(0.82, 0.29);
    this.dynamic = this.add.graphics().setDepth(4);
    // Purely visual sprites, aligned to the unchanged deterministic course geometry.
    this.add.image(1660, 404, mechanismTexture('rail')).setOrigin(0)
      .setDisplaySize(366, 9).setDepth(2.1);
    this.lifts = VOLCANO_LIFTS.map(lift => this.add.tileSprite(lift.x, lift.top, lift.w, lift.h, BASALT)
      .setOrigin(0).setDepth(3.5).setTileScale(0.39).setTint(0x9ca6a5));
    this.covers = VOLCANO_COVERS.map(cover => this.add.tileSprite(cover.x, cover.y, cover.w, cover.h, BASALT)
      .setOrigin(0).setDepth(3.8).setTileScale(0.44).setTint(0xb7a3a4));
    this.plate = this.add.image(VOLCANO_PLATE.x, 399, mechanismTexture('plate')).setOrigin(0)
      .setDisplaySize(VOLCANO_PLATE.w, 6).setDepth(3.9);
    this.gate = this.add.image(VOLCANO_GATE.x + VOLCANO_GATE.w / 2, VOLCANO_GATE.y - 7,
      mechanismTexture('closed')).setOrigin(0.5, 0)
      .setDisplaySize(72, VOLCANO_GATE.h + 7).setDepth(4.1);
    this.crate = this.add.image(this.state.crateX, VOLCANO_CRATE.y, mechanismTexture('block')).setOrigin(0)
      .setDisplaySize(VOLCANO_CRATE.w, VOLCANO_CRATE.h).setDepth(5.1);
    // Size against the visible body (sprites have transparent margins), not the frame.
    const totemHeight = 68 * getCharacterDisplayScale(this.characterId) * 0.88;
    this.totems = VOLCANO_CHECKPOINTS.map(point => {
      const stone = this.add.image(point.x - 26, point.y, TOTEM).setOrigin(0.5, 1).setDepth(5.3);
      const rune = this.add.image(stone.x, stone.y, TOTEM_GLYPH).setOrigin(0.5, 1).setDepth(5.4)
        .setBlendMode(Phaser.BlendModes.ADD);
      stone.setScale(totemHeight / stone.height);
      rune.setScale(totemHeight / rune.height);
      return { stone, rune };
    });
    this.avatar = this.add.image(this.state.x, this.state.feet, textureKey(this.characterId, 'side'))
      .setOrigin(0.5, 0.94).setDepth(6);
    this.setPose('side');
    this.jewel = addJewelShard(this, 'fire', VOLCANO_JEWEL.x, VOLCANO_JEWEL.y, 47).setDepth(7).setVisible(!this.owned);

    const keyboard = this.input.keyboard;
    if (keyboard) {
      this.cursors = keyboard.createCursorKeys();
      this.leftKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.rightKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D);
      this.jumpKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.exitKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    }
    const hudCamera = this.cameras.add(0, 0, width, height, false, 'volcano-ui');
    hudCamera.ignore(this.children.getAll());
    this.drawHud(width, height);

    const release = (pointer: Phaser.Input.Pointer): void => {
      this.touchL.delete(pointer.id);
      this.touchR.delete(pointer.id);
    };
    const clear = (): void => {
      this.touchL.clear();
      this.touchR.clear();
      this.touchJump = false;
    };
    onTouchControlsHidden(this, clear);
    const retry=()=>this.retryAtTotem();
    this.events.on('adventure-retry',retry);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.events.off('adventure-retry',retry));
    this.events.on(Phaser.Scenes.Events.SLEEP, clear);
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.game.events.on(Phaser.Core.Events.BLUR, clear);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off('pointerup', release);
      this.input.off('pointerupoutside', release);
      this.game.events.off(Phaser.Core.Events.BLUR, clear);
      this.events.off(Phaser.Scenes.Events.SLEEP, clear);
      clear();
    });

    this.renderWorld();
    this.renderHud();
    this.mainCamera.fadeIn(350, 16, 11, 20);
  }

  update(_time: number, delta: number): void {
    if (this.left) return;
    if (this.exitKey && Phaser.Input.Keyboard.JustDown(this.exitKey)) {
      this.goBack();
      return;
    }
    const left = this.cursors?.left.isDown || this.leftKey?.isDown || this.touchL.size > 0;
    const right = this.cursors?.right.isDown || this.rightKey?.isDown || this.touchR.size > 0;
    const jump = this.touchJump || !!(this.cursors &&
      (Phaser.Input.Keyboard.JustDown(this.cursors.space) ||
        Phaser.Input.Keyboard.JustDown(this.cursors.up) || Phaser.Input.Keyboard.JustDown(this.jumpKey)));
    this.touchJump = false;
    const move = left === right ? 0 : (left ? -1 : 1);
    advanceVolcano(this.state, delta / 1000, move, jump);
    if (this.owned) this.state.completed = false;

    if (this.state.defeated) {
      this.left = true;
      setVillageEnergy(0);
      this.registry.set('arkanis.player.energy', 0);
      this.renderWorld();
      this.renderHud();
      this.mainCamera.shake(170, 0.006);
      this.time.delayedCall(220, () => {
        this.scene.launch('GameOverScene', { characterId: this.characterId, sourceSceneKey: 'FireVolcanoScene' });
        this.scene.pause();
      });
      return;
    }
    if (this.state.checkpoint !== this.lastCheckpoint) {
      this.lastCheckpoint = this.state.checkpoint;
      this.mainCamera.flash(260, 238, 140, 62);
    } else if (this.state.hitCount !== this.lastHit) {
      this.mainCamera.shake(95, 0.0025);
    }
    this.lastHit = this.state.hitCount;
    if (this.state.gateOpen && !this.lastGateOpen) {
      this.lastGateOpen = true;
      this.mainCamera.shake(160, 0.0016);
    }

    const nextCenter = Phaser.Math.Clamp(this.state.x + 140, 480, VOLCANO_WIDTH - 480);
    this.cameraX = Phaser.Math.Linear(this.cameraX, nextCenter, Math.min(1, delta * 0.007));
    this.mainCamera.centerOn(this.cameraX, VOLCANO_HEIGHT / 2);
    this.background.setX(this.cameraX).setTilePosition(this.cameraX * 0.38, 0);
    this.renderWorld();
    this.renderHud();

    if (this.state.completed && !this.owned) {
      this.left = true;
      this.jewel.setVisible(false);
      this.mainCamera.fadeOut(480, 38, 15, 15);
      this.time.delayedCall(500, () =>
        this.scene.start('FireJewelRevealScene', { characterId: this.characterId }));
    }
  }

  private retryAtTotem():void {
    if(!this.state.defeated)return;
    retryVolcanoAtCheckpoint(this.state);
    this.left=false;
    this.lastHit=this.state.hitCount;
    this.lastCheckpoint=this.state.checkpoint;
    this.lastGateOpen=this.state.gateOpen;
    this.touchL.clear();this.touchR.clear();this.touchJump=false;
    if(this.cursors)Object.values(this.cursors).forEach(k=>k.reset());
    this.leftKey?.reset();this.rightKey?.reset();this.jumpKey?.reset();this.exitKey?.reset();
    this.cameraX=Phaser.Math.Clamp(this.state.x+140,480,VOLCANO_WIDTH-480);
    this.mainCamera.shakeEffect.reset();
    this.mainCamera.fadeEffect.reset();
    this.mainCamera.centerOn(this.cameraX,VOLCANO_HEIGHT/2).fadeIn(340,29,17,14);
    this.background.setX(this.cameraX).setTilePosition(this.cameraX*.38,0);
    this.renderWorld();
    this.renderHud();
  }

  private goBack(): void {
    if (this.left) return;
    this.left = true;
    this.scene.start('FireLandsScene', { characterId: this.characterId, returnFromVolcano: true });
  }

  private setPose(pose: Pose): void {
    if (this.pose === pose) return;
    this.pose = pose;
    this.avatar.setTexture(textureKey(this.characterId, pose));
    const size = 68 * getCharacterDisplayScale(this.characterId);
    this.avatar.setDisplaySize(size, size);
  }

  private drawTerrain(graphics: Phaser.GameObjects.Graphics): void {
    // All highlighted edges line up with the model's actual landing surfaces.
    for (const slab of VOLCANO_FLOORS) {
      drawBasalt(graphics, slab, true);
      graphics.lineStyle(2, 0xff9342, 0.83).beginPath().moveTo(slab.x, slab.y + 2)
        .lineTo(slab.x + slab.w, slab.y + 2).strokePath();
      graphics.lineStyle(1, 0xffd0a3, 0.42).beginPath().moveTo(slab.x + 4, slab.y + 1)
        .lineTo(slab.x + slab.w - 4, slab.y + 1).strokePath();
    }
    for (const slab of VOLCANO_STONES) drawBasalt(graphics, slab, false);

    const { x: altarX, y: jewelY, floorY } = VOLCANO_JEWEL;
    graphics.fillStyle(0x68434a).fillRoundedRect(altarX - 56, floorY - 12, 112, 12, 3);
    graphics.fillStyle(0x362734).fillRoundedRect(altarX - 45, floorY - 21, 90, 12, 3);
    graphics.lineStyle(2, 0xff9750).strokeRoundedRect(altarX - 45, floorY - 21, 90, 11, 3);
    graphics.lineStyle(1, 0xedb383, 0.45).strokeEllipse(altarX, jewelY - 1, 84, 108);
    graphics.lineStyle(1, 0xedb383, 0.43).strokeEllipse(altarX, jewelY - 1, 99, 121);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      graphics.fillStyle(0xfaa358, 0.62).fillCircle(altarX + Math.cos(a) * 50, jewelY - 1 + Math.sin(a) * 61, 2.2);
    }
  }

  private renderWorld(): void {
    const s = this.state;
    const g = this.dynamic.clear();
    const t = s.clock;
    const worldLeft = Math.max(0, this.cameraX - 500);
    const worldRight = Math.min(VOLCANO_WIDTH, this.cameraX + 500);
    this.magma.setX(worldLeft).setTilePosition(worldLeft - t * 18, Math.sin(t * 2) * 1.7);
    g.fillGradientStyle(0xff9135, 0xff9135, 0x842135, 0x842135, 0.43, 0.43, 0.52, 0.52)
      .fillRect(worldLeft, VOLCANO_LAVA_Y, worldRight - worldLeft, 57);
    for (const [layer, tint, alpha] of [[0, 0xffd557, 0.94], [7, 0xff9167, 0.68], [22, 0xffa35a, 0.34]] as const) {
      g.lineStyle(layer ? 1.15 : 2.6, tint, alpha);
      for (let x = Math.floor(worldLeft / 12) * 12; x < worldRight; x += 12) {
        const wave = (v: number): number =>
          VOLCANO_LAVA_Y + layer + Math.sin(v / (32 + layer) + t * (4 - layer / 23)) * (2 + layer / 8)
          + Math.sin(v / 17 - t * 2.5) * 0.85;
        if (!layer || Math.sin(x * 0.07 - t * 0.6) > -0.57)
          g.beginPath().moveTo(x, wave(x)).lineTo(x + 12, wave(x + 12)).strokePath();
      }
    }
    for (let i = 0; i < 24; i++) {
      const x = worldLeft + ((i * 149.7) % 1000);
      const ascent = (t * (13 + (i % 5) * 3) + i * 19) % 273;
      const y = VOLCANO_LAVA_Y - ascent;
      g.fillStyle(i % 3 ? 0xffa245 : 0xf6d391, 0.48 * (1 - ascent / 273))
        .fillCircle(x + Math.sin(t * 0.8 + i) * 13, y, i % 4 === 0 ? 2.2 : 1.15);
    }
    this.totems.forEach(({ stone, rune }, index) => {
      const lit = index <= s.checkpoint;
      stone.setTint(lit ? 0xffffff : 0xaa8982);
      rune.setAlpha(lit ? 0.48 + Math.sin(t * 3.6 + index) * 0.12 : 0.08);
    });
    const gateTexture = mechanismTexture(s.gateOpen ? 'open' : 'closed');
    if (this.gate.texture.key !== gateTexture) {
      this.gate.setTexture(gateTexture).setDisplaySize(72, VOLCANO_GATE.h + 7);
    }
    // A restrained cyan edge makes the latched plate readable without another prop.
    this.plate.setTint(s.gateOpen ? 0xbfffe7 : 0xffffff);
    if (s.gateOpen) {
      g.lineStyle(1.5, 0x92efe0, 0.9).beginPath().moveTo(VOLCANO_PLATE.x + 3, 399)
        .lineTo(VOLCANO_PLATE.x + VOLCANO_PLATE.w - 3, 399).strokePath();
    }

    this.renderExpandedHazards(g, worldLeft, worldRight);
    for (const vent of VOLCANO_VENTS) {
      if (vent.x < worldLeft - 30 || vent.x > worldRight + 30) continue;
      const inAir = volcanoVentState(vent, t);
      const direction = Math.sign(vent.endY - vent.y);
      if (inAir.projectileY !== null) {
        const y = inAir.projectileY;
        g.fillStyle(0xff9838, 0.21).fillCircle(vent.x, y, 22);
        for (let n = 5; n > 0; n--) g.fillStyle(0xff7833, (6 - n) * 0.1)
          .fillCircle(vent.x + Math.sin(t * 26 + n) * n * 1.1, y - direction * (8 + 5 * n), 10 - n);
        g.fillStyle(0xb72d2e).fillCircle(vent.x, y, 15);
        g.fillStyle(0xff7831).fillCircle(vent.x, y, 13);
        g.fillStyle(0xffcb50).fillCircle(vent.x + 1.6, y + direction * 3, 8.5);
        g.fillStyle(0xfff1a5).fillCircle(vent.x + 2, y + direction * 3, 4.2);
      }
    }
    if (!this.owned) {
      this.jewel.y = VOLCANO_JEWEL.y + Math.sin(t * 3.6) * 5;
      this.jewel.setAngle(Math.sin(t * 1.6) * 6);
      g.fillStyle(0xf86541, 0.16 + 0.035 * Math.sin(t * 5)).fillCircle(this.jewel.x, this.jewel.y, 38);
      g.fillStyle(0xfcb871, 0.12).fillCircle(this.jewel.x, this.jewel.y, 26);
    }

    this.crate.setX(s.crateX);
    const anim = Math.floor(t * 10) % 4;
    const pose: Pose = !s.grounded ? (s.vy < 0 ? 'jump-rise' : 'jump-fall') :
      (s.pushing ? (anim % 2 ? 'push-01' : 'push-02') :
        (Math.abs(s.vx) < 14 || anim % 2 === 0 ? 'side' : anim === 1 ? 'side1' : 'side2'));
    this.setPose(pose);
    this.avatar.setPosition(s.x, s.feet + (s.pushing ? 0.3 : 0)).setFlipX(s.face < 0);
    this.avatar.setAlpha(s.invulnerable > 0 && Math.floor(s.invulnerable * 16) % 2 ? 0.52 : 1);
  }

  private renderExpandedHazards(g: Phaser.GameObjects.Graphics, left: number, right: number): void {
    const { clock } = this.state;
    const visible = (x: number, width: number): boolean => x + width >= left - 40 && x <= right + 40;
    VOLCANO_LIFTS.forEach((lift, i) => {
      const body = volcanoLiftSolid(lift, clock);
      const sprite = this.lifts[i];
      sprite.setVisible(visible(body.x, body.w));
      if (!sprite.visible) return;
      const { x, y, w, h } = body;
      sprite.setPosition(x, y);
      // Suspension links and metal rails make the moving landing surface
      // distinguishable from ordinary stone without any instruction overlay.
      const railY = Math.max(0, lift.top - 95);
      for (const tieX of [x + 9, x + w - 9]) {
        g.lineStyle(2, 0x251c24, .93).lineBetween(tieX, railY, tieX, y + 3);
        for (let j = railY + 4; j < y; j += 8)
          g.lineStyle(1.05, 0xb68e73, .64).strokeEllipse(tieX, j, 4, 8);
        g.fillStyle(0x533834).fillCircle(tieX, y + 6, 3.2);
      }
      g.fillGradientStyle(0xfac189, 0xe7a673, 0x63434c, 0x553746, .9, .9, .74, .74)
        .fillRect(x, y, w, 5);
      g.lineStyle(1.1, 0x27202a, .91).strokeRect(x, y + 5, w, Math.max(2, h - 5));
      for (let j = x + 17; j < x + w - 11; j += 22)
        g.fillStyle(0x201c24, .85).fillCircle(j, y + 9, 1.4);
    });
    VOLCANO_COVERS.forEach((cover, i) => {
      const sprite = this.covers[i];
      const x = this.state.coverXs[i] ?? cover.x, { y, w, h } = cover;
      sprite.setVisible(visible(x, w));
      if (!sprite.visible) return;
      sprite.setPosition(x, y);
      g.lineStyle(2.1, 0xc3a88d, .82).strokeRect(x + 2, y + 2, w - 4, h - 4);
      g.lineStyle(1.0, 0x2d2330, .92).strokeRect(x + 5, y + 6, w - 10, h - 11);
      g.lineStyle(1.4, 0xe6bb83, .74).strokeCircle(x + w * .5, y + h * .49, Math.min(13, w * .25));
      g.fillStyle(0xe5a567, .63).fillTriangle(x + w * .5, y + h * .36,
        x + w * .58, y + h * .58, x + w * .44, y + h * .52);
    });
    for (const lane of VOLCANO_FIRE_LANES) {
      // Only draw projectiles in flight. There is deliberately no idle
      // launcher decal, origin ring or pre-fire indicator.
      const x = volcanoFireLaneX(lane, clock, this.state.coverXs);
      if (x === null || !visible(x, 0)) continue;
      const y = lane.y, d = Math.sign(lane.endX - lane.x);
      for (let n = 5; n > 0; n--) g.fillStyle(0xff7022, (6 - n) * .095)
        .fillEllipse(x - d * (9 + n * 6), y + Math.sin(clock * 33 + n) * n * 1.25, 20 - n * 2, 9.5 - n);
      g.fillStyle(0xfc8039, .19).fillEllipse(x, y, 44, 37);
      g.fillStyle(0xb92628).fillEllipse(x, y, 32, 27);
      g.fillStyle(0xff6a24).fillEllipse(x, y, 28, 22);
      g.fillStyle(0xffbd4f).fillEllipse(x + d * 4, y - 1, 20, 15);
      g.fillStyle(0xffefb5).fillEllipse(x + d * 7, y - 2, 10, 7);
    }
  }

  private drawHud(w: number, h: number): void {
    const worldBefore = new Set(this.children.getAll());
    const uiScale = w / 1920;
    const x = (n: number): number => n * uiScale;
    const paint = this.add.graphics();
    paint.fillStyle(0x160f1c, 0.91).fillRoundedRect(x(34), x(22), w - x(68), x(110), x(19));
    paint.lineStyle(x(2), 0xb56a4c, 0.78).strokeRoundedRect(x(34), x(22), w - x(68), x(110), x(19));
    paint.lineStyle(x(1.2), 0xe7a475, 0.2).strokeRoundedRect(x(40), x(27), w - x(80), x(100), x(14));
    const font = (size: number, color: string, bold = false): Phaser.Types.GameObjects.Text.TextStyle => ({
      fontFamily: 'Arial, sans-serif', fontSize: `${x(size)}px`, color, fontStyle: bold ? 'bold' : 'normal'
    });
    this.add.text(x(67), x(41), 'LAS TIERRAS DEL FUEGO', font(16, PAL.amber, true));
    this.add.text(x(64), x(65), 'La Fragua del Volcán', font(34, PAL.cream, true));
    this.chapterText = this.add.text(w / 2, x(49), chapterLabel(0), font(22, PAL.cream, true)).setOrigin(0.5, 0);
    paint.lineStyle(x(2), 0x947067, 0.75).beginPath().moveTo(w / 2 - x(90), x(96))
      .lineTo(w / 2 + x(90), x(96)).strokePath();
    this.trailIcons = VOLCANO_CHECKPOINTS.map((_, i) => {
      const progress = i / Math.max(1, VOLCANO_CHECKPOINTS.length - 1);
      return this.add.circle(w / 2 + x(-90 + progress * 180), x(96), x(7), 0x70464a)
        .setStrokeStyle(x(1.8), 0xbc8b73);
    });
    createCoinBadge(this, w - x(626), x(75), uiScale);
    this.add.text(w - x(496), x(41), 'PROTECCIÓN', font(16, PAL.muted, true));
    this.heartIcons = [0, 1, 2].map(n =>
      this.add.text(w - x(499) + x(n * 37), x(67), '◆', font(31, PAL.ember, true)));
    createAdventureLivesBadge(this,w-x(291),x(97),uiScale,true);
    const exit = this.add.text(w - x(58), x(48), '←  Volver al exterior', {
      ...font(21, PAL.cream, true), backgroundColor: '#482631', padding: {x: x(17), y: x(13)}
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    exit.on('pointerdown', () => this.goBack());
    const touch = (kind: MagicTouchKind, cx: number, diameter: number, callback: (pointer: Phaser.Input.Pointer) => void): void => {
      const btn = createMagicTouchButton(this,cx,raisedTouchY(h - x(145),w),x(diameter),kind);
      bindMagicTouchFeedback(btn,kind);
      btn.on('pointerdown', callback);
    };
    if (this.sys.game.device.input.touch) {
      const needed = 2 - this.input.manager.pointersTotal;
      if (needed > 0) this.input.addPointer(needed);
      touch('left', x(80), 84, p => this.touchL.add(p.id));
      touch('right', x(176), 84, p => this.touchR.add(p.id));
      touch('jump', w - x(120), 116, () => { this.touchJump = true; });
    }
    this.mainCamera.ignore(this.children.getAll().filter(o => !worldBefore.has(o)));
  }

  private renderHud(): void {
    const s = this.state;
    this.heartIcons.forEach((heart, index) => heart.setAlpha(index < s.hearts ? 1 : 0.22));
    this.trailIcons.forEach((dot, index) => dot.setFillStyle(
      index <= s.checkpoint ? 0xffab68 : 0x593744, index <= s.checkpoint ? 1 : 0.75));
    this.chapterText.setText(chapterLabel(s.x));
  }
}

function drawBasalt(graphics: Phaser.GameObjects.Graphics, s: VolcanoSolid, floor: boolean): void {
  const { x, y, w, h } = s;
  graphics.fillGradientStyle(0x1d1926, 0x1d1926, 0x170d1d, 0x170d1d, 0.0, 0.0, 0.46, 0.46)
    .fillRect(x, y, w, h);
  graphics.fillGradientStyle(0xe4a177, 0xd89562, 0x75514c, 0x493744, 0.76, 0.76, 0.15, 0.15)
    .fillRect(x, y, w, floor ? 6 : 5);
  for (let i = 0; i * 27 + 8 < w; i++) {
    const l = x + i * 27 + 8;
    const seed = Math.abs(i * 37 + x * 3);
    const y2 = 9 + (seed % 15);
    if (i % 3 !== 2) {
      graphics.lineStyle(1.05, 0x291e29, 0.49).beginPath().moveTo(l, y + 3)
        .lineTo(l - 2, y + 7).lineTo(l + 4, y + y2).strokePath();
    }
    if (floor && i % 4 === 1) {
      graphics.lineStyle(1.3, 0xd5572e, 0.57).beginPath().moveTo(l - 6, y + 1)
        .lineTo(l - 3, y + 13).lineTo(l + 2, y + 17).lineTo(l + 1, y + y2 + 13).strokePath();
      graphics.lineStyle(0.75, 0xffb35d, 0.73).beginPath().moveTo(l - 6, y + 1)
        .lineTo(l - 3, y + 11).lineTo(l + 1, y + 15).strokePath();
    }
  }
  graphics.lineStyle(1.2, floor ? 0xfcb681 : 0xb68c7f, 0.77).beginPath()
    .moveTo(x, y).lineTo(x + w, y).strokePath();
  graphics.lineStyle(1.2, 0x1a1520, 0.88).strokeRect(x, y + (floor ? 6 : 1), w, h - (floor ? 6 : 1));
}
