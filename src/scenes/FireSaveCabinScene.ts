import * as Phaser from 'phaser';
import { activateSaveTotem, getActiveSaveTotem } from '../adventureSaveTotem';
import { getCharacterAssets, getCharacterDisplayScale } from '../characterAssets';
import { characters, type CharacterId } from '../gameData';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import { getVillageProgress } from '../villageProgress';
import { FIRE_ADVENTURE_REGISTRY_PREFIX, type FireAdventureProgress } from '../fireLandsAdventure';
import { fireUtilityItems } from '../utilityHudItems';

const ROOM_ART = 'workshop-interior';
const STONE_ART = 'fire-save-totem-stone';
const W = 960, H = 540;
const TOTEM = { x: 620, y: 255 };
const DOOR = { x: 480, y: 471 };
const REBIRTH = { x: 620, y: 314 };
type Facing = 'up' | 'side' | 'down';

export class FireSaveCabinScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private resumed = false;
  private leaving = false;
  private ui!: PlayableUiController;
  private player!: Phaser.GameObjects.Sprite;
  private pulse!: Phaser.GameObjects.Arc;
  private seal!: Phaser.GameObjects.Graphics;
  private hint!: Phaser.GameObjects.Text;
  private keys!: Phaser.Types.Input.Keyboard.CursorKeys;
  private facing: Facing = 'up';
  private poseName = '';
  private action = false;
  private noticeUntil = 0;
  private notice = '';

  constructor() { super('FireSaveCabinScene'); }

  init(data: { characterId?: CharacterId; resumed?: boolean } = {}): void {
    this.characterId = data.characterId ?? 'tiana';
    this.resumed = data.resumed === true;
    this.leaving = this.action = false;
    this.notice = this.poseName = '';
    this.noticeUntil = 0;
    this.facing = 'up';
  }

  preload(): void {
    preloadPlayableUiAssets(this);
    if (!this.textures.exists(ROOM_ART)) this.load.image(ROOM_ART, './assets/world/fire-lands/workshop/interior.webp');
    if (!this.textures.exists(STONE_ART)) this.load.image(STONE_ART, './assets/world/fire-lands/volcano/checkpoint-totem.webp');
    for (const [pose, path] of Object.entries(getCharacterAssets(this.characterId))) {
      const key = this.texture(pose);
      if (!this.textures.exists(key)) this.load.image(key, path);
    }
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#161013').setZoom(2).centerOn(W / 2, H / 2);
    this.add.image(W / 2, H / 2, ROOM_ART).setDisplaySize(W, H);
    this.add.ellipse(TOTEM.x, TOTEM.y - 2, 72, 20, 0x070c12, .55).setDepth(TOTEM.y - .2);
    this.add.image(TOTEM.x, TOTEM.y, STONE_ART).setOrigin(.5, 1)
      .setDisplaySize(78, 123).setDepth(TOTEM.y);
    this.pulse = this.add.circle(TOTEM.x, TOTEM.y - 61, 30, 0x55dfc7, .14)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(TOTEM.y + .1);
    this.tweens.add({ targets: this.pulse, scale: 1.26, duration: 980, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.seal = this.add.graphics().setPosition(TOTEM.x, TOTEM.y - 61).setDepth(TOTEM.y + .2);
    this.refreshSeal();

    const spawn = this.resumed ? REBIRTH : DOOR;
    this.player = this.add.sprite(spawn.x, spawn.y, this.texture('up'));
    this.pose('up');
    const character = characters.find(entry => entry.id === this.characterId) ?? characters[0];
    this.ui = createPlayableUi(this, this.characterId, character.name, getVillageProgress().energy, { carpetOwned: false });
    const supplies = this.registry.get(FIRE_ADVENTURE_REGISTRY_PREFIX + this.characterId) as FireAdventureProgress | undefined;
    if (supplies) this.ui.updateUtilityItems(fireUtilityItems(supplies));
    this.ui.updateStatus('CABAÑA DE BASALTO');
    this.hint = this.add.text(960, 1002, '', {
      fontFamily: 'Georgia, serif', fontSize: '29px', color: '#fff2d6',
      backgroundColor: '#201821ee', padding: { x: 16, y: 8 }, align: 'center', wordWrap: { width: 1160 }
    }).setOrigin(.5).setScrollFactor(0).setDepth(1240);
    this.ui.showOnUiCamera(this.hint);
    this.keys = this.input.keyboard!.createCursorKeys();
    const keyboard = this.input.keyboard!;
    const press = (event: KeyboardEvent) => { if (!event.repeat) this.action = true; };
    keyboard.on('keydown-SPACE', press);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => keyboard.off('keydown-SPACE', press));
    if (this.resumed) this.say('El tótem te devuelve a la aventura.', 2600);
    this.updateHint();
    this.cameras.main.fadeIn(330, 24, 12, 9);
  }

  update(time: number, delta: number): void {
    if (this.leaving) return;
    const touchAction = this.ui.consumeShootRequest();
    const action = this.action || touchAction;
    this.action = false;
    const d = this.ui.touchDirections;
    const dx = +Boolean(this.keys.right.isDown || d.right) - +Boolean(this.keys.left.isDown || d.left);
    const dy = +Boolean(this.keys.down.isDown || d.down) - +Boolean(this.keys.up.isDown || d.up);
    if ((action || dy > 0) && this.nearDoor()) { this.leave(); return; }
    if (action && this.nearTotem()) this.activate();
    if (dx || dy) {
      const magnitude = Math.hypot(dx, dy), step = Math.min(delta, 50) * .145;
      const x = Phaser.Math.Clamp(this.player.x + step * dx / magnitude, 100, 860);
      const y = Phaser.Math.Clamp(this.player.y + step * dy / magnitude, 205, 482);
      if (this.walkable(x, this.player.y)) this.player.x = x;
      if (this.walkable(this.player.x, y)) this.player.y = y;
      this.facing = dx ? 'side' : dy > 0 ? 'down' : 'up';
      if (dx) this.player.setFlipX(dx < 0);
      else this.player.setFlipX(false);
      this.pose(this.facing + (Math.floor(time / 118) % 4 === 1 ? '1' : Math.floor(time / 118) % 4 === 3 ? '2' : ''));
    } else this.pose(this.facing);
    this.updateHint();
  }

  private walkable(x: number, y: number): boolean {
    return (y <= 451 || Math.abs(x - DOOR.x) < 70) &&
      Math.hypot(x - TOTEM.x, (y - TOTEM.y) * 1.45) > 31;
  }

  private get saved(): boolean { return getActiveSaveTotem() === 'fire'; }
  private nearDoor(): boolean { return Math.abs(this.player.x - DOOR.x) < 65 && this.player.y >= 451; }
  private nearTotem(): boolean { return Math.hypot(this.player.x - TOTEM.x, this.player.y - TOTEM.y) <= 68; }

  private activate(): void {
    if (this.saved) {
      this.say('Este es tu punto de retorno.', 1900);
      return;
    }
    activateSaveTotem('fire');
    this.refreshSeal();
    this.cameras.main.flash(250, 56, 144, 135, false);
    this.say('Punto de retorno guardado · Al volver, perderás monedas y objetos.', 3900);
  }

  private refreshSeal(): void {
    const active = this.saved, color = active ? 0x94ffe0 : 0xe7d2ab;
    this.pulse.setVisible(active);
    this.seal.clear().lineStyle(2.4, color, active ? 1 : .68).strokeCircle(0, 0, 18)
      .beginPath().moveTo(-9, -1).lineTo(0, -11).lineTo(9, -1).lineTo(0, 11).closePath().strokePath()
      .lineBetween(0, -7, 0, 7).lineBetween(-5, 1, 5, 1);
  }

  private say(message: string, duration: number): void { this.notice = message; this.noticeUntil = this.time.now + duration; }

  private updateHint(): void {
    const next = this.time.now < this.noticeUntil ? this.notice : this.nearDoor()
      ? 'Abajo / Espacio / ✦: volver al poblado'
      : this.nearTotem() ? (this.saved ? 'Tótem del retorno · Punto guardado' : 'Tótem del retorno · Espacio / ✦: guardar') : '';
    if (next !== this.hint.text) this.hint.setText(next).setVisible(!!next);
  }

  private texture(pose: string): string { return `fire-save-${this.characterId}-${pose}`; }
  private pose(pose: string): void {
    this.player.setDepth(this.player.y + .3);
    if (pose === this.poseName) return;
    this.poseName = pose;
    const size = 58 * getCharacterDisplayScale(this.characterId);
    this.player.setTexture(this.texture(pose)).setDisplaySize(size, size)
      .setOrigin(.5, this.characterId === 'manel' || this.characterId === 'cintia' ? .94 : .81);
  }

  private leave(): void {
    this.leaving = true;
    this.cameras.main.once('camerafadeoutcomplete', () => {
      if (this.scene.isSleeping('FireLandsScene')) {
        this.scene.wake('FireLandsScene');
        this.scene.stop();
      } else {
        this.scene.start('FireLandsScene', { characterId: this.characterId, returnFromSaveCabin: true });
      }
    });
    this.cameras.main.fadeOut(220, 24, 12, 9);
  }
}
