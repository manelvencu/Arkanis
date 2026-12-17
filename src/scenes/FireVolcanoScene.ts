import * as Phaser from 'phaser';
import { getCharacterPlatformAssets, getCharacterDisplayScale } from '../characterAssets';
import { type CharacterId } from '../gameData';
import { getVillageProgress } from '../villageProgress';
import {
  createVolcanoState, advanceVolcano, volcanoVentState, VOLCANO_WIDTH, VOLCANO_HEIGHT, VOLCANO_LAVA_Y,
  VOLCANO_FLOORS, VOLCANO_STONES, VOLCANO_CRATE, VOLCANO_GATE, VOLCANO_CHECKPOINTS,
  VOLCANO_PLATE, VOLCANO_JEWEL, VOLCANO_VENTS, type VolcanoSolid, type VolcanoState
} from '../fireVolcanoCourse';

const BACKDROP = 'fire-volcano-cavern';
const SHARD = 'fire-volcano-shard';
const BASALT = 'fire-volcano-basalt';
const MAGMA = 'fire-volcano-magma';
type Pose = keyof ReturnType<typeof getCharacterPlatformAssets>;
const textureKey = (character: CharacterId, pose: Pose): string => `volcano-${character}-${pose}`;
const CHAPTERS = [
  'I · El puente quebrado', 'II · La forja dormida', 'III · El corazón de la montaña'
] as const;
const PAL = {
  cream: '#fff2db', muted: '#cfb39c', amber: '#ffc575',
  cyan: '#79e1fb', ember: '#ff8661', ink: 0x17121c
} as const;

export class FireVolcanoScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private state!: VolcanoState;
  private avatar!: Phaser.GameObjects.Image;
  private background!: Phaser.GameObjects.TileSprite;
  private dynamic!: Phaser.GameObjects.Graphics;
  private crate!: Phaser.GameObjects.Graphics;
  private crateTexture!: Phaser.GameObjects.TileSprite;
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
  private statusText!: Phaser.GameObjects.Text;
  private heartIcons: Phaser.GameObjects.Text[] = [];
  private trailIcons: Phaser.GameObjects.Arc[] = [];
  private lastHit = 0;
  private lastRespawn = 0;
  private lastCheckpoint = 0;
  private lastGateOpen = false;
  private hint = '';
  private hintUntil = 0;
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
    this.lastHit = this.lastRespawn = this.lastCheckpoint = 0;
    this.lastGateOpen = false;
    this.hint = '';
    this.hintUntil = 0;
    this.pose = undefined;
    this.owned = getVillageProgress().fireFragmentObtained;
  }

  preload(): void {
    if (!this.textures.exists(BACKDROP))
      this.load.image(BACKDROP, './assets/world/fire-lands/volcano/cavern.webp');
    if (!this.textures.exists(BASALT))
      this.load.image(BASALT, './assets/world/fire-lands/volcano/basalt.webp');
    if (!this.textures.exists(MAGMA))
      this.load.image(MAGMA, './assets/world/fire-lands/volcano/magma.webp');
    if (!this.textures.exists(SHARD)) this.load.image(SHARD, './assets/story/fire-fragment-item.webp');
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
    this.magma = this.add.tileSprite(0, VOLCANO_LAVA_Y - 1, VOLCANO_WIDTH, 61, MAGMA)
      .setOrigin(0).setDepth(3).setTileScale(0.82, 0.29);
    this.dynamic = this.add.graphics().setDepth(4);
    this.crateTexture = this.add.tileSprite(this.state.crateX, VOLCANO_CRATE.y, VOLCANO_CRATE.w,
      VOLCANO_CRATE.h, BASALT).setOrigin(0).setDepth(5).setTileScale(0.46)
      .setTilePosition(83, 24).setTint(0xffcfb2);
    this.crate = this.add.graphics().setDepth(5.1);
    this.avatar = this.add.image(this.state.x, this.state.feet, textureKey(this.characterId, 'side'))
      .setOrigin(0.5, 0.94).setDepth(6);
    this.setPose('side');
    this.jewel = this.add.image(VOLCANO_JEWEL.x, VOLCANO_JEWEL.y, SHARD)
      .setDisplaySize(39, 39).setDepth(7).setVisible(!this.owned);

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
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.game.events.on(Phaser.Core.Events.BLUR, clear);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off('pointerup', release);
      this.input.off('pointerupoutside', release);
      this.game.events.off(Phaser.Core.Events.BLUR, clear);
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

    if (this.state.respawnCount !== this.lastRespawn) {
      this.lastRespawn = this.state.respawnCount;
      this.setHint('La llama guía te ha devuelto al último refugio.');
      this.mainCamera.flash(230, 238, 120, 71);
    } else if (this.state.checkpoint !== this.lastCheckpoint) {
      this.lastCheckpoint = this.state.checkpoint;
      this.setHint('Refugio encendido · protección restaurada');
      this.mainCamera.flash(260, 74, 161, 180);
    } else if (this.state.hitCount !== this.lastHit) {
      this.setHint('¡Cuidado! La luz de la grieta anuncia la próxima bola.');
      this.mainCamera.shake(95, 0.0025);
    }
    this.lastHit = this.state.hitCount;
    if (this.state.gateOpen && !this.lastGateOpen) {
      this.lastGateOpen = true;
      this.setHint('¡La forja se abre! Salta por encima del bloque y sigue.');
      this.mainCamera.shake(160, 0.0016);
    }

    const nextCenter = Phaser.Math.Clamp(this.state.x + 140, 480, VOLCANO_WIDTH - 480);
    this.cameraX = this.state.respawnCount !== 0 && Math.abs(nextCenter - this.cameraX) > 550
      ? nextCenter : Phaser.Math.Linear(this.cameraX, nextCenter, Math.min(1, delta * 0.007));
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

  private goBack(): void {
    if (this.left) return;
    this.left = true;
    this.scene.start('FireLandsScene', { characterId: this.characterId, returnFromVolcano: true });
  }

  private setHint(label: string): void {
    this.hint = label;
    this.hintUntil = this.state.clock + 3.6;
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

    // Guide rails and gold pressure plate are physical, not a hidden hotspot.
    graphics.fillStyle(0x73605c, 1).fillRoundedRect(1660, 404, 366, 9, 3);
    graphics.lineStyle(1, 0xe4ae78, 0.66).strokeRoundedRect(1660, 404, 366, 9, 3);
    for (let x = 1668; x < 2030; x += 18) graphics.fillStyle(0x2a2330).fillCircle(x, 408, 1.65);
    const gate = VOLCANO_GATE;
    graphics.fillStyle(0x201c2b).fillRect(gate.x - 12, gate.y - 7, gate.w + 24, 21);
    graphics.lineStyle(3, 0x886759).strokeRoundedRect(gate.x - 12, gate.y - 7, gate.w + 24, 21, 4);
    graphics.fillStyle(0x827464).fillCircle(gate.x + gate.w / 2, gate.y + 4, 5);
    graphics.fillStyle(0x261d2b).fillRect(gate.x - 9, gate.y + 10, 4, gate.h - 11)
      .fillRect(gate.x + gate.w + 5, gate.y + 10, 4, gate.h - 11);

    for (const point of VOLCANO_CHECKPOINTS) {
      graphics.fillStyle(0x222033).fillRoundedRect(point.x - 10, point.y - 25, 20, 25, 3);
      graphics.lineStyle(2, 0xc49b70).strokeRoundedRect(point.x - 10, point.y - 25, 20, 25, 3);
      graphics.fillStyle(0x81716a).fillRect(point.x - 14, point.y - 4, 28, 4);
    }
    const altarX = VOLCANO_JEWEL.x;
    graphics.fillStyle(0x68434a).fillRoundedRect(altarX - 56, 371, 112, 12, 3);
    graphics.fillStyle(0x362734).fillRoundedRect(altarX - 45, 362, 90, 12, 3);
    graphics.lineStyle(2, 0xff9750).strokeRoundedRect(altarX - 45, 362, 90, 11, 3);
    graphics.lineStyle(1, 0xedb383, 0.45).strokeEllipse(altarX, 330, 84, 108);
    graphics.lineStyle(1, 0xedb383, 0.43).strokeEllipse(altarX, 330, 99, 121);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      graphics.fillStyle(0xfaa358, 0.62).fillCircle(altarX + Math.cos(a) * 50, 330 + Math.sin(a) * 61, 2.2);
    }

    for (const [x, y, label] of [
      [189, 362, '→  LA FRAGUA'],
      [526, 356, 'SALTO'],
      [1841, 332, 'EMPUJA EL BLOQUE →'],
      [3608, 320, 'EL FRAGMENTO →']
    ] as const) {
      this.add.text(x, y, label, {
        fontFamily: 'Arial, sans-serif', fontSize: '10px', fontStyle: 'bold',
        color: '#ffc899', backgroundColor: '#281824', padding: {x: 7, y: 4}
      }).setOrigin(0.5).setDepth(3);
    }
  }

  private renderWorld(): void {
    const s = this.state;
    const g = this.dynamic.clear();
    const t = s.clock;
    const worldLeft = Math.max(0, this.cameraX - 500);
    const worldRight = Math.min(VOLCANO_WIDTH, this.cameraX + 500);
    this.magma.setTilePosition(-t * 18, Math.sin(t * 2) * 1.7);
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
    for (const [index, point] of VOLCANO_CHECKPOINTS.entries()) {
      if (point.x < worldLeft - 35 || point.x > worldRight + 35) continue;
      const alive = index <= s.checkpoint;
      const glow = 0.74 + Math.sin(t * 7 + index) * 0.12;
      g.fillStyle(alive ? 0x63d9fa : 0x985e41, alive ? glow * 0.16 : 0.12)
        .fillCircle(point.x, point.y - 22, 23);
      g.fillStyle(alive ? 0xaaf2ff : 0xa67352, alive ? glow : 0.55)
        .fillEllipse(point.x, point.y - 27, 8, 13);
    }
    const gate = VOLCANO_GATE;
    if (!s.gateOpen) {
      g.fillStyle(0x39293a).fillRect(gate.x, gate.y, gate.w, gate.h);
      g.lineStyle(2, 0xe28c5f).strokeRect(gate.x, gate.y, gate.w, gate.h);
      for (let y = gate.y + 12; y <= gate.y + gate.h - 11; y += 14)
        g.fillStyle(0x6a4e52).fillRect(gate.x + 4, y, gate.w - 8, 4);
      g.fillStyle(0xff9563).fillCircle(gate.x + gate.w / 2, gate.y + 82, 5);
    }
    g.fillStyle(s.gateOpen ? 0x30877f : 0x603e3d).fillRoundedRect(VOLCANO_PLATE.x, 399, VOLCANO_PLATE.w, 6, 2);
    g.lineStyle(1.5, s.gateOpen ? 0x92efe0 : 0xffb881).strokeRoundedRect(VOLCANO_PLATE.x, 399, VOLCANO_PLATE.w, 6, 2);

    for (const vent of VOLCANO_VENTS) {
      if (vent.x < worldLeft - 30 || vent.x > worldRight + 30) continue;
      const inAir = volcanoVentState(vent, t);
      const direction = Math.sign(vent.endY - vent.y);
      const pulse = inAir.warning ? 0.43 + 0.53 * Math.abs(Math.sin(t * 26)) : 0.15;
      g.fillStyle(0x201626).fillEllipse(vent.x, vent.y, 47, 13);
      g.lineStyle(2, 0xf78e46, pulse).strokeEllipse(vent.x, vent.y, 47, 13);
      g.fillStyle(0xffa948, pulse * 0.25).fillCircle(vent.x, vent.y, 22 + inAir.warning * 11);
      if (inAir.warning > 0) {
        for (let n = 0; n < 8; n++) g.fillStyle(0xffa955, pulse * (0.62 - n * 0.044))
          .fillRect(vent.x - 1, vent.y + (direction * (14 + n * 19)), 2, 8);
        for (let n = 0; n < 3; n++) {
          const y = vent.y + direction * (20 + n * 11);
          g.lineStyle(1.7, 0xffcd6f, pulse).beginPath().moveTo(vent.x - 6, y - direction * 3)
            .lineTo(vent.x, y + direction * 3).lineTo(vent.x + 6, y - direction * 3).strokePath();
        }
      }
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

    this.crateTexture.setX(s.crateX);
    this.crate.clear();
    drawBasalt(this.crate, { ...VOLCANO_CRATE, x: s.crateX }, false);
    this.crate.lineStyle(2, 0xc89b69, 0.89).strokeRoundedRect(s.crateX + 4, 362, VOLCANO_CRATE.w - 8, 39, 3);
    this.crate.fillStyle(0x211d2b).fillCircle(s.crateX + VOLCANO_CRATE.w / 2, 381, 9);
    this.crate.lineStyle(1.5, s.gateOpen ? 0x84e8dc : 0xefb077).strokeCircle(s.crateX + VOLCANO_CRATE.w / 2, 381, 9);
    const anim = Math.floor(t * 10) % 4;
    const pose: Pose = !s.grounded ? (s.vy < 0 ? 'jump-rise' : 'jump-fall') :
      (s.pushing ? (anim % 2 ? 'push-01' : 'push-02') :
        (Math.abs(s.vx) < 14 || anim % 2 === 0 ? 'side' : anim === 1 ? 'side1' : 'side2'));
    this.setPose(pose);
    this.avatar.setPosition(s.x, s.feet + (s.pushing ? 0.3 : 0)).setFlipX(s.face < 0);
    this.avatar.setAlpha(s.invulnerable > 0 && Math.floor(s.invulnerable * 16) % 2 ? 0.52 : 1);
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
    this.chapterText = this.add.text(w / 2, x(49), CHAPTERS[0], font(22, PAL.cream, true)).setOrigin(0.5, 0);
    paint.lineStyle(x(2), 0x947067, 0.75).beginPath().moveTo(w / 2 - x(90), x(96))
      .lineTo(w / 2 + x(90), x(96)).strokePath();
    this.trailIcons = [-90, 0, 90].map(offset =>
      this.add.circle(w / 2 + x(offset), x(96), x(7), 0x70464a).setStrokeStyle(x(1.8), 0xbc8b73));
    this.add.text(w - x(496), x(41), 'PROTECCIÓN', font(16, PAL.muted, true));
    this.heartIcons = [0, 1, 2].map(n =>
      this.add.text(w - x(499) + x(n * 42), x(64), '♥', font(37, PAL.ember, true)));
    const exit = this.add.text(w - x(58), x(48), '←  Volver al exterior', {
      ...font(21, PAL.cream, true), backgroundColor: '#482631', padding: {x: x(17), y: x(13)}
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    exit.on('pointerdown', () => this.goBack());
    this.statusText = this.add.text(w / 2, h - x(24), '', {
      ...font(21, PAL.cream), backgroundColor: '#1b121e', align: 'center',
      padding: { x: x(15), y: x(8) }, wordWrap: { width: w * 0.73 }
    }).setOrigin(0.5, 1);
    const touch = (label: string, cx: number, callback: (pointer: Phaser.Input.Pointer) => void): void => {
      const btn = this.add.text(cx, h - x(112), label, {
        ...font(30, PAL.cream, true), backgroundColor: '#422735', padding: { x: x(23), y: x(13) }
      }).setOrigin(0.5, 1).setAlpha(0.87).setInteractive({ useHandCursor: true });
      btn.on('pointerdown', callback);
    };
    if (this.sys.game.device.input.touch) {
      const needed = 2 - this.input.manager.pointersTotal;
      if (needed > 0) this.input.addPointer(needed);
      touch('◀', x(80), p => this.touchL.add(p.id));
      touch('▶', x(176), p => this.touchR.add(p.id));
      touch('↑ Saltar', w - x(120), () => { this.touchJump = true; });
    }
    this.mainCamera.ignore(this.children.getAll().filter(o => !worldBefore.has(o)));
  }

  private renderHud(): void {
    const s = this.state;
    this.heartIcons.forEach((heart, index) => heart.setAlpha(index < s.hearts ? 1 : 0.22));
    this.trailIcons.forEach((dot, index) => dot.setFillStyle(
      index <= s.checkpoint ? 0xffab68 : 0x593744, index <= s.checkpoint ? 1 : 0.75));
    this.chapterText.setText(CHAPTERS[s.checkpoint]);
    const instruction = s.clock < this.hintUntil ? this.hint :
      this.owned ? 'El fragmento está en el portador. Esc para volver al exterior.' :
        s.x >= 1620 && s.x < 2080 && !s.gateOpen ? 'Empuja el bloque hasta la placa para abrir la reja.' :
          s.x < 580 ? '← →  Mover     ·     Espacio  Saltar     ·     Esc  Volver' :
            s.x > 3500 ? 'Acércate al fragmento para colocarlo en el portador.' :
              'Fíjate en las señales de lava. Las llamas azules guardan tu avance.';
    this.statusText.setText(instruction);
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
