import { raisedTouchY } from '../touchControlLayout';
import * as Phaser from 'phaser';
import { characters, type CharacterId } from '../gameData';
import { getCharacterAssets, getCharacterDisplayScale } from '../characterAssets';
import {
  FIRE_CACHES, FIRE_VOLCANO_ENTRY, FIRE_VOLCANO_RETURN, FIRE_ONWARD_PORTAL, FIRE_PULSE_FORGE, FIRE_PULSE_COOLDOWN_MS, buyFireForgePulse,
  FIRE_ADVENTURE_REGISTRY_PREFIX, newFireAdventure, collectFireCache, hasFireCacheRecovery, useFireCacheRecovery,
  findFireTilePlacement, placeFireTile, damagingFireFissure, isFireLavaCrack,
  type FireAdventureProgress, type FireFrostTile, type FireCache
} from '../fireLandsAdventure';
import { FIRE_SAVE_CABIN_EXIT, isFireSaveCabinDoorApproach } from '../fireSaveCabin';
import { WORKSHOP_DOOR, isWorkshopDoorApproach } from '../fireWorkshop';
import { FIRE_LAVA_MASK } from '../fireLandsLavaMask';
import { getVillageProgress, setVillageEnergy } from '../villageProgress';
import { isFireLandsWalkable, FIRE_LANDS_HOUSES, FIRE_LANDS_ART_SCALE, FIRE_LANDS_PROP_TYPES, FIRE_LANDS_PROPS, FIRE_NORTHWEST_BRIDGE_OCCLUDERS, fireNorthwestBridgeHorizontalStep } from '../fireLandsNavigation';
import { createFireVillagers, preloadFireVillagers, updateFireVillagers, type FireVillager } from '../fireLandsVillagers';
import { createFireGuardians, preloadFireGuardian, updateFireGuardians, OBSIDIAN_GUARDIAN_DAMAGE, type FireGuardian } from '../fireLandsGuardian';
import { FORGE_PULSE_RADIUS, FORGE_PULSE_HALF_ANGLE, repelGuardian } from '../fireLandsGuardianBehavior';
import { getCoinBalance } from '../coinWallet';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';

interface FireLandsSceneData {
  characterId?: CharacterId;
  returnFromVolcano?: boolean;
  returnFromSaveCabin?: boolean;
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


const FIRE_DAMAGE_AMOUNT = 10;
const FIRE_DAMAGE_COOLDOWN_MS = 850;
const FOOT_OFFSET_Y = 20;
const WORLD_SCALE = FIRE_LANDS_ART_SCALE;
const TILE_ART = 'fire-frost-tile';
const TILE_ACTION_DISTANCE = 22;
const CACHE_ACTION_DISTANCE = 19;
const GATE_ACTION_DISTANCE = 22;
const VOLCANO_ART = 'fire-volcano-entry';
const CACHE_CLOSED_ART = 'fire-cache-closed';
const CACHE_OPEN_ART = 'fire-cache-open';
const CACHE_ART_SCALE = 0.8;
const CACHE_WIDTH = 22 * CACHE_ART_SCALE;
const CACHE_CLOSED_HEIGHT = 15 * CACHE_ART_SCALE;
const CACHE_OPEN_HEIGHT = 22 * CACHE_ART_SCALE;
const HUD_TILE_X = 1356;
const HUD_TILE_Y = 82;
const DAMAGE_OVERLAY_KEY = 'fire-damage-diagnostic';
const DAMAGE_MASK_WIDTH = 1400;
const DAMAGE_MASK_HEIGHT = 1050;

type ActionTarget =
  | { kind: 'tile'; tile: FireFrostTile }
  | { kind: 'cache'; cache: FireCache }
  | { kind: 'forge' }
  | { kind: 'workshop' }
  | { kind: 'save-cabin' }
  | { kind: 'volcano' }
  | { kind: 'portal' };

export class FireLandsScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private player!: Phaser.Physics.Arcade.Sprite;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private facing: Facing = 'side';
  private ui!: PlayableUiController;
  private mapRequested = false;
  private damageViewEnabled = false;
  private damageViewRevision = -1;
  private damageViewLayer?: Phaser.GameObjects.Image;
  private damageViewFeet?: Phaser.GameObjects.Arc;
  private damageViewButton!: Phaser.GameObjects.Text;
  private damageViewLegend!: Phaser.GameObjects.Text;
  private actionRequested = false;
  private overviewEnabled = false;
  private lastDamageAt = -FIRE_DAMAGE_COOLDOWN_MS;
  private gameOver = false;
  private pulseReadyAt = 0;
  private aim = { x: 1, y: 0 };
  private transitioning = false;
  private returning = false;
  private returningFromSaveCabin = false;
  private adventure!: FireAdventureProgress;
  private status = '';
  private hint!: Phaser.GameObjects.Text;
  private tileCounter!: Phaser.GameObjects.Text;
  private tileHudIcon!: Phaser.GameObjects.Image;
  private tilePreview!: Phaser.GameObjects.Image;
  private noticeUntil = 0;
  private notice = '';
  private readonly cacheSprites = new Map<string, Phaser.GameObjects.Image>();
  private readonly mapMarkers: Phaser.GameObjects.GameObject[] = [];
  private villagers: FireVillager[] = [];
  private guardians: FireGuardian[] = [];

  constructor() {
    super('FireLandsScene');
  }

  init(data: FireLandsSceneData): void {
    this.characterId = data.characterId ?? 'tiana';
    this.facing = 'side';
    this.overviewEnabled = false;
    this.mapRequested = false;
    this.damageViewEnabled = false;
    this.damageViewRevision = -1;
    this.damageViewLayer = undefined;
    this.damageViewFeet = undefined;
    this.actionRequested = false;
    this.lastDamageAt = -FIRE_DAMAGE_COOLDOWN_MS;
    this.gameOver = false;
    this.pulseReadyAt = 0;
    this.aim = { x: 1, y: 0 };
    this.transitioning = false;
    this.returning = data.returnFromVolcano ?? false;
    this.returningFromSaveCabin = data.returnFromSaveCabin ?? false;
    this.status = '';
    this.notice = '';
    this.noticeUntil = 0;
    this.cacheSprites.clear();
    this.mapMarkers.length = 0;
    const registryKey = FIRE_ADVENTURE_REGISTRY_PREFIX + this.characterId;
    const saved = this.registry.get(registryKey) as FireAdventureProgress | undefined;
    this.adventure = saved && Array.isArray(saved.placedTiles) ? saved : newFireAdventure();
    this.adventure.usedCacheRecoveries ??= [];
    this.registry.set(registryKey, this.adventure);
  }

  preload(): void {
    this.load.image(BACKGROUND_TEXTURE_KEY, './assets/world/fire-lands-world-01.webp');
    for (const kind of new Set(FIRE_LANDS_HOUSES.map(house => house.kind))) {
      this.load.image(`fire-house-${kind}`, `./assets/world/fire-lands/houses/${kind}.webp`);
    }
    for (const type of Object.keys(FIRE_LANDS_PROP_TYPES)) {
      this.load.image(`fire-prop-${type}`, `./assets/world/fire-lands/props/${type}.webp`);
    }
    preloadFireVillagers(this);
    preloadFireGuardian(this);
    preloadPlayableUiAssets(this);
    const assetRoot = './assets/world/fire-lands/adventure';
    this.load.image(TILE_ART, `${assetRoot}/frost-tile.webp`);
    this.load.image(VOLCANO_ART, `${assetRoot}/volcano-entry.webp`);
    this.load.image(CACHE_CLOSED_ART, `${assetRoot}/cache-closed.webp`);
    this.load.image(CACHE_OPEN_ART, `${assetRoot}/cache-open.webp`);
    Object.entries(getCharacterAssets(this.characterId)).forEach(([key, path]) => {
      this.load.image(this.playerTexture(key), path);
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
    this.createBridgePillarLayers();
    for (const house of FIRE_LANDS_HOUSES) {
      const x = house.x * FIRE_LANDS_ART_SCALE;
      const y = house.y * FIRE_LANDS_ART_SCALE;
      this.add.image(x, y, `fire-house-${house.kind}`)
        .setOrigin(0.5, 1)
        .setDisplaySize(house.width * FIRE_LANDS_ART_SCALE, house.height * FIRE_LANDS_ART_SCALE)
        .setDepth(y);
      if (house.id === 'quarry-home') {
        this.add.text(x, (house.y-34)*WORLD_SCALE, 'HERRERÍA', {
          fontFamily:'Georgia, serif',fontSize:'13px',fontStyle:'bold',
          color:'#ffedc9',backgroundColor:'#3c271c',padding:{x:6,y:3}
        }).setOrigin(0.5).setDepth(y+0.1);
      }
    }
    for (const prop of FIRE_LANDS_PROPS) {
      const dimensions = FIRE_LANDS_PROP_TYPES[prop.type];
      const y = prop.y * FIRE_LANDS_ART_SCALE;
      this.add.image(prop.x * FIRE_LANDS_ART_SCALE, y, `fire-prop-${prop.type}`)
        .setOrigin(0.5, 1)
        .setDisplaySize(dimensions.width * FIRE_LANDS_ART_SCALE, dimensions.height * FIRE_LANDS_ART_SCALE)
        .setDepth(y);
    }
    this.createAdventureObjects();
    this.villagers = createFireVillagers(this);
    this.guardians = createFireGuardians(this);
    this.createPlayer();
    this.cursors = this.input.keyboard!.createCursorKeys();
    const keyboard = this.input.keyboard!;
    const askAction = (event: KeyboardEvent): void => { if (!event.repeat) this.actionRequested = true; };
    const askMap = (event: KeyboardEvent): void => { if (!event.repeat) this.mapRequested = true; };
    keyboard.on('keydown-SPACE', askAction);
    const askDamageView = (event: KeyboardEvent): void => { if (!event.repeat) this.toggleDamageView(); };
    keyboard.on('keydown-M', askMap);
    keyboard.on('keydown-G', askDamageView);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard.off('keydown-SPACE', askAction);
      keyboard.off('keydown-M', askMap);
      keyboard.off('keydown-G', askDamageView);
    });

    this.cameras.main.setZoom(2);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    this.cameras.main.fadeIn(500, 18, 5, 2);

    const progress = getVillageProgress();
    const character = characters.find((item) => item.id === this.characterId) ?? characters[0];
    this.ui = createPlayableUi(
      this, this.characterId, character.name, progress.energy, { carpetOwned: false }
    );
    this.registry.set('arkanis.player.energy', progress.energy);
    this.createAdventureHud();
    this.say(this.returning
      ? (progress.fireFragmentObtained
        ? 'El fragmento está a salvo. El portal del noreste se ha abierto.'
        : 'Puedes volver a la Cámara del Fuego cuando estés listo.')
      : 'Busca losetas en los arcones, esquiva las grietas y alcanza la Cámara del Fuego.' ,
      6000);
    this.updateAdventureHud();
  }

  update(time: number, delta: number): void {
    const map = this.mapRequested;
    const action = this.actionRequested;
    this.mapRequested = this.actionRequested = false;
    const touchAction = this.ui.consumeShootRequest();
    if (this.gameOver || this.transitioning) return;
    updateFireVillagers(this.villagers, delta);
    if (map) this.toggleOverview();
    if (this.overviewEnabled) {
      this.updateAdventureHud();
      return;
    }
    let x = 0;
    let y = 0;
    if (this.cursors.left.isDown || this.ui.touchDirections.left) x -= 1;
    if (this.cursors.right.isDown || this.ui.touchDirections.right) x += 1;
    if (this.cursors.up.isDown || this.ui.touchDirections.up) y -= 1;
    if (this.cursors.down.isDown || this.ui.touchDirections.down) y += 1;
    if (x || y) {
      const length = Math.hypot(x, y);
      this.aim = { x: x / length, y: y / length };
    }
    // A timely defensive input can interrupt a guardian before its contact hit.
    if (action || touchAction) this.performAction();
    if (this.transitioning) return;
    const feet = this.playerFeet();
    const safeCache = FIRE_CACHES.some(cache => cache.rest && Math.hypot(cache.x - feet.x, cache.y - feet.y) <= CACHE_ACTION_DISTANCE);
    updateFireGuardians(this.guardians, feet, delta,
      () => this.takeWorldDamage(time, OBSIDIAN_GUARDIAN_DAMAGE, '¡Guardián de obsidiana! Aléjate de su territorio.'),
      point => isFireLavaCrack(point.x, point.y), safeCache);
    if (this.gameOver) return;
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0);

    if (x === 0 && y === 0) {
      this.player.anims.stop();
      this.player.setTexture(this.playerTexture(this.facing));
      this.checkDamageTile(time);
      this.updateAdventureHud();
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
      const alongDeck = dy === 0 && dx !== 0
        ? fireNorthwestBridgeHorizontalStep(this.player.x, this.player.y + FOOT_OFFSET_Y, dx / steps)
        : undefined;
      if (alongDeck) {
        this.player.setPosition(alongDeck.x, alongDeck.y - FOOT_OFFSET_Y);
        continue;
      }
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
    this.player.anims.play(this.walkAnimation(this.facing), true);
    this.player.setDepth(this.player.y + 20);
    this.checkDamageTile(time);
    this.updateAdventureHud();
  }

  private toggleOverview(): void {
    this.overviewEnabled = !this.overviewEnabled;
    if (this.overviewEnabled) {
      this.cameras.main.stopFollow();
      this.cameras.main.removeBounds();
      const zoom = Math.min(this.scale.width / WORLD_WIDTH, this.scale.height / WORLD_HEIGHT) * 0.92;
      this.cameras.main.setZoom(zoom);
      this.cameras.main.centerOn(WORLD_WIDTH / 2, WORLD_HEIGHT / 2);
    } else {
      this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      this.cameras.main.setZoom(2);
      this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
    }
    this.rebuildOverviewMarkers();
    this.updateAdventureHud();
  }

  private toggleDamageView(): void {
    if (this.gameOver || this.transitioning || !this.damageViewButton) return;
    this.damageViewEnabled = !this.damageViewEnabled;
    this.damageViewButton.setBackgroundColor(this.damageViewEnabled ? '#8b2159' : '#211821');
    this.damageViewLegend.setVisible(this.damageViewEnabled);
    this.updateDamageView();
  }

  private updateDamageView(): void {
    if (!this.damageViewEnabled) {
      this.damageViewLayer?.setVisible(false);
      this.damageViewFeet?.setVisible(false);
      return;
    }
    const texture = this.textures.exists(DAMAGE_OVERLAY_KEY)
      ? this.textures.get(DAMAGE_OVERLAY_KEY) as Phaser.Textures.CanvasTexture
      : this.textures.createCanvas(DAMAGE_OVERLAY_KEY, DAMAGE_MASK_WIDTH, DAMAGE_MASK_HEIGHT);
    if (!texture) return;
    if (!this.damageViewLayer) {
      // The collision predicate rounds to the nearest artwork pixel. Shift
      // texture edges half a pixel so each span is centered on that sample.
      this.damageViewLayer = this.add.image(-WORLD_SCALE/2, -WORLD_SCALE/2, DAMAGE_OVERLAY_KEY)
        .setOrigin(0,0).setDisplaySize(WORLD_WIDTH,WORLD_HEIGHT).setDepth(4150);
      this.ui.ignoreWorldObject(this.damageViewLayer);
      this.damageViewFeet = this.add.circle(0,0,9,0x55ffef).setStrokeStyle(3,0x102328).setDepth(4250);
      this.ui.ignoreWorldObject(this.damageViewFeet);
    }
    if (this.damageViewRevision !== this.adventure.placedTiles.length) {
      const ctx = texture.getContext();
      ctx.clearRect(0,0,DAMAGE_MASK_WIDTH,DAMAGE_MASK_HEIGHT);
      ctx.fillStyle = 'rgba(255,24,164,0.82)';
      for (const [row,spans] of Object.entries(FIRE_LAVA_MASK)) {
        const y = Number(row);
        for (let i=0;i<spans.length;i+=2) ctx.fillRect(spans[i],y,spans[i+1]-spans[i],1);
      }
      // Match isOnFireFrostTile's diamond exactly: already protected heat
      // is removed from the magenta mask, not just covered by an icon.
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#fff';
      for (const tile of this.adventure.placedTiles) {
        const x=tile.x+0.5,y=tile.y+0.5;
        ctx.beginPath();
        ctx.moveTo(x-tile.halfWidth,y);
        ctx.lineTo(x,y-tile.halfHeight);
        ctx.lineTo(x+tile.halfWidth,y);
        ctx.lineTo(x,y+tile.halfHeight);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      texture.refresh();
      this.damageViewRevision=this.adventure.placedTiles.length;
    }
    const {x,y} = this.playerFeet();
    const raw = isFireLavaCrack(x,y);
    const dangerous = damagingFireFissure(this.adventure,x,y);
    const status = dangerous ? 'lava activa' : raw ? 'lava protegida por loseta' : 'sin lava activa';
    this.damageViewLayer.setVisible(true);
    this.damageViewFeet?.setPosition(x*WORLD_SCALE,y*WORLD_SCALE)
      .setRadius(this.overviewEnabled ? 15 : 9).setVisible(true);
    const legend = `Magenta: daño del suelo · Punto turquesa: tus pies · Los guardianes no se marcan
`
      + `Pies (${x.toFixed(1)}, ${y.toFixed(1)}): ${status}`;
    if (this.damageViewLegend.text !== legend) this.damageViewLegend.setText(legend);
  }

  private isWalkableFootPoint(spriteX: number, spriteY: number): boolean {
    return isFireLandsWalkable(spriteX, spriteY + FOOT_OFFSET_Y);
  }

  private playerFeet(): { x: number; y: number } {
    return { x: this.player.x / WORLD_SCALE, y: (this.player.y + FOOT_OFFSET_Y) / WORLD_SCALE };
  }

  private nearestTarget(): ActionTarget | undefined {
    const point = this.playerFeet();
    const candidates: { target: ActionTarget; distance: number }[] = [];
    const consider = (target: ActionTarget, obj: { x: number; y: number }, max: number): void => {
      const distance = Math.hypot(point.x - obj.x, point.y - obj.y);
      if (distance <= max) candidates.push({ target, distance });
    };
    // Reaching an entrance must be sufficient even with zero tiles. Give
    // door interaction precedence over nearby hot ground at its threshold.
    if (Math.hypot(point.x - FIRE_VOLCANO_ENTRY.x, point.y - FIRE_VOLCANO_ENTRY.y) <= GATE_ACTION_DISTANCE) {
      return { kind: 'volcano' };
    }
    if (getVillageProgress().fireFragmentObtained &&
      Math.hypot(point.x - FIRE_ONWARD_PORTAL.x, point.y - FIRE_ONWARD_PORTAL.y) <= GATE_ACTION_DISTANCE) {
      return { kind: 'portal' };
    }
    if (Math.hypot(point.x - FIRE_PULSE_FORGE.x, point.y - FIRE_PULSE_FORGE.y) <= FIRE_PULSE_FORGE.reach) {
      return { kind: 'forge' };
    }
    if (isFireSaveCabinDoorApproach(point.x, point.y)) return { kind: 'save-cabin' };
    if (isWorkshopDoorApproach(point.x, point.y)) return { kind: 'workshop' };
    // Pressing Action directly beside an exhausted chest must not spend a
    // frost tile on a crack just outside the chest's own safe rock.
    const chestAtHand = FIRE_CACHES.find(cache =>
      (cache.rest || !this.adventure.opened.includes(cache.id)) &&
      Math.hypot(cache.x - point.x, cache.y - point.y) <= 9);
    if (chestAtHand) return { kind: 'cache', cache: chestAtHand };
    const tile = findFireTilePlacement(this.adventure, point.x, point.y, TILE_ACTION_DISTANCE);
    if (tile && (this.adventure.tiles > 0 || !this.adventure.forgePulseOwned)) consider({ kind: 'tile', tile }, tile, TILE_ACTION_DISTANCE);
    for (const cache of FIRE_CACHES) {
      if (!this.adventure.opened.includes(cache.id) || hasFireCacheRecovery(this.adventure, cache)) {
        consider({ kind: 'cache', cache }, cache, CACHE_ACTION_DISTANCE);
      }
    }
    consider({ kind: 'portal' }, FIRE_ONWARD_PORTAL, GATE_ACTION_DISTANCE);
    return candidates.sort((a, b) => a.distance - b.distance)[0]?.target;
  }

  private createBridgePillarLayers(): void {
    // The map stays immutable. Repaint only the foreground pillar silhouettes,
    // straight from the illustration, on their feet-sorted world depths.
    const source = this.textures.get(BACKGROUND_TEXTURE_KEY).getSourceImage();
    if (!(source instanceof HTMLImageElement || source instanceof HTMLCanvasElement)) return;
    FIRE_NORTHWEST_BRIDGE_OCCLUDERS.forEach(({ outline, frontY }, index) => {
      const key = `fire-northwest-pillar-${index}`;
      const left = Math.floor(Math.min(...outline.map(([x]) => x)) * WORLD_SCALE);
      const top = Math.floor(Math.min(...outline.map(([, y]) => y)) * WORLD_SCALE);
      if (!this.textures.exists(key)) {
        const right = Math.ceil(Math.max(...outline.map(([x]) => x)) * WORLD_SCALE);
        const bottom = Math.ceil(Math.max(...outline.map(([, y]) => y)) * WORLD_SCALE);
        const texture = this.textures.createCanvas(key, right - left, bottom - top);
        if (!texture) return;
        const ctx = texture.getContext();
        ctx.beginPath();
        outline.forEach(([x, y], i) => {
          const px = x * WORLD_SCALE - left;
          const py = y * WORLD_SCALE - top;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(source, -left, -top);
        texture.refresh();
      }
      this.add.image(left, top, key).setOrigin(0, 0).setDepth(frontY * WORLD_SCALE);
    });
  }

  private createAdventureObjects(): void {
    // All interactions are world-space overlays, not edits to the illustration.
    const addGroundImage = (key: string, x: number, y: number, width: number, height: number) =>
      this.add.image(x * WORLD_SCALE, y * WORLD_SCALE, key).setOrigin(0.5, 1)
        .setDisplaySize(width * WORLD_SCALE, height * WORLD_SCALE).setDepth(y * WORLD_SCALE);
    for (const cache of FIRE_CACHES) {
      const opened = this.adventure.opened.includes(cache.id);
      this.cacheSprites.set(cache.id, addGroundImage(
        opened ? CACHE_OPEN_ART : CACHE_CLOSED_ART, cache.x, cache.y, CACHE_WIDTH, opened ? CACHE_OPEN_HEIGHT : CACHE_CLOSED_HEIGHT
      ));
    }
    for (const tile of this.adventure.placedTiles) this.addFrostTile(tile, false);
    // The entrance stands into the volcano face, with controls at its threshold.
    addGroundImage(VOLCANO_ART, FIRE_VOLCANO_ENTRY.x, FIRE_VOLCANO_ENTRY.y - 7, 57, 48);
    const gateName = this.add.text(FIRE_VOLCANO_ENTRY.x * WORLD_SCALE, (FIRE_VOLCANO_ENTRY.y - 58) * WORLD_SCALE,
      'CÁMARA DEL FUEGO', { fontFamily: 'Georgia', fontSize: '13px', color: '#ffdfa8',
        stroke: '#1e0f0b', strokeThickness: 4 }).setOrigin(0.5).setDepth(4000);
    gateName.setResolution(2);
  }

  private addFrostTile(tile: FireFrostTile, isLive = true): void {
    const image = this.add.image(tile.x * WORLD_SCALE, tile.y * WORLD_SCALE, TILE_ART)
      .setDisplaySize(tile.halfWidth * 2 * WORLD_SCALE, tile.halfHeight * 2 * WORLD_SCALE)
      .setDepth(3);
    if (isLive) this.ui.ignoreWorldObject(image);
  }

  private createAdventureHud(): void {
    const show = <T extends Phaser.GameObjects.GameObject>(object: T): T => {
      this.ui.showOnUiCamera(object);
      return object;
    };
    this.tilePreview = this.add.image(0, 0, TILE_ART).setDepth(4).setAlpha(0.42).setVisible(false);
    this.ui.ignoreWorldObject(this.tilePreview);
    this.tileHudIcon = show(this.add.image(HUD_TILE_X, HUD_TILE_Y, TILE_ART).setDisplaySize(39, 19).setScrollFactor(0).setDepth(1010));
    this.tileCounter = show(this.add.text(1382, 82, '', {
      fontFamily: 'Arial', fontSize: '28px', fontStyle: 'bold', color: '#174650'
    }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(1010));
    this.hint = show(this.add.text(960, 1002, '', {
      fontFamily: 'Georgia, serif', fontSize: '30px', color: '#fff2d6',
      backgroundColor: '#17101bee', align: 'center', padding: { x: 24, y: 12 },
      wordWrap: { width: 1030 }
    }).setOrigin(0.5).setScrollFactor(0).setDepth(1250));
    const mapButton = show(this.add.text(931, 140, 'MAPA  ·  M', {
      fontFamily: 'Arial', color: '#fff0c8', fontSize: '24px', fontStyle: 'bold',
      backgroundColor: '#211821', padding: { x: 17, y: 9 }
    }).setOrigin(0.5).setScrollFactor(0).setDepth(1230).setInteractive({ useHandCursor: true }));
    mapButton.on('pointerdown', () => { if (!this.gameOver && !this.transitioning) this.toggleOverview(); });
    this.damageViewButton = show(this.add.text(1140, 140, 'DAÑO  ·  G', {
      fontFamily: 'Arial', color: '#fff0f8', fontSize: '24px', fontStyle: 'bold',
      backgroundColor: '#211821', padding: { x: 17, y: 9 }
    }).setOrigin(0.5).setScrollFactor(0).setDepth(1230).setInteractive({ useHandCursor: true }));
    this.damageViewButton.on('pointerdown', () => this.toggleDamageView());
    this.damageViewLegend = show(this.add.text(960, 194, '', {
      fontFamily: 'Arial', color: '#fff2f9', fontSize: '22px', align: 'center',
      backgroundColor: '#211821ee', padding: { x: 16, y: 8 }
    }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(1230).setVisible(false));
    show(this.add.text(1710, raisedTouchY(964), 'ACCIÓN', {
      fontFamily: 'Arial', color: '#ffead2', fontSize: '22px', fontStyle: 'bold',
      stroke: '#211821', strokeThickness: 5
    }).setOrigin(0.5).setScrollFactor(0).setDepth(1201));
  }

  private rebuildOverviewMarkers(): void {
    for (const marker of this.mapMarkers) marker.destroy();
    this.mapMarkers.length = 0;
    if (!this.overviewEnabled) return;
    const marker = (x: number, y: number, label: string, color: number) => {
      const dot = this.add.circle(x * WORLD_SCALE, y * WORLD_SCALE, 18, color)
        .setStrokeStyle(5, 0x221523).setDepth(4200);
      const text = this.add.text(x * WORLD_SCALE, y * WORLD_SCALE - 22, label, {
        fontFamily: 'Arial', fontSize: '42px', color: '#fff8e4', stroke: '#1f1220', strokeThickness: 12
      }).setOrigin(0.5, 1).setDepth(4201);
      this.mapMarkers.push(dot, text);
      this.ui.ignoreWorldObject(dot);
      this.ui.ignoreWorldObject(text);
    };
    for (const tile of this.adventure.placedTiles) marker(tile.x, tile.y, '', 0x8feaff);
    for (const cache of FIRE_CACHES) {
      if (!this.adventure.opened.includes(cache.id)) marker(cache.x, cache.y, 'Arcón', 0xffdb8b);
    }
    marker(WORKSHOP_DOOR.x, WORKSHOP_DOOR.y, 'Herrería', 0xecad74);
    marker(FIRE_VOLCANO_ENTRY.x, FIRE_VOLCANO_ENTRY.y, 'Volcán', 0xfccd78);
    marker(FIRE_ONWARD_PORTAL.x, FIRE_ONWARD_PORTAL.y, 'Portal', 0xce9bff);
    const feet = this.playerFeet();
    marker(feet.x, feet.y, 'Tú', 0xf8f2de);
  }

  private updateAdventureHud(): void {
    this.updateDamageView();
    const status = 'TIERRAS DEL FUEGO';
    if (status !== this.status) {
      this.status = status;
      this.ui.updateStatus(status);
    }
    const count = `× ${this.adventure.tiles}`;
    if (this.tileCounter.text !== count) this.tileCounter.setText(count);
    let hint = '';
    const target = !this.overviewEnabled && !this.gameOver && !this.transitioning ? this.nearestTarget() : undefined;
    if (target?.kind === 'tile' && this.adventure.tiles > 0) {
      this.tilePreview.setPosition(target.tile.x * WORLD_SCALE, target.tile.y * WORLD_SCALE)
        .setDisplaySize(target.tile.halfWidth * 2 * WORLD_SCALE, target.tile.halfHeight * 2 * WORLD_SCALE)
        .setVisible(true);
    } else this.tilePreview.setVisible(false);
    if (this.overviewEnabled) {
      hint = 'Azul: loseta colocada  ·  Oro: arcón  ·  M: volver';
    } else if (this.notice && this.time.now < this.noticeUntil) {
      hint = this.notice;
    } else if (target?.kind === 'tile') {
      hint = this.adventure.tiles > 0
        ? 'Espacio: cubrir esta parte de la grieta'
        : 'No te quedan losetas. Busca un arcón en el mapa.';
    } else if (target?.kind === 'cache') {
      hint = this.adventure.opened.includes(target.cache.id)
        ? (hasFireCacheRecovery(this.adventure, target.cache)
          ? 'Puesto seguro  ·  Espacio / ✦: recuperar energía (1 vez)'
          : 'Arcón agotado · Puesto seguro')
        : `${target.cache.name}  ·  Espacio: abrir`;
    } else if (target?.kind === 'forge') {
      hint = this.adventure.forgePulseOwned ? 'Fragua del poblado · Pulso de Fragua aprendido'
        : 'Fragua del poblado · Espacio / ✦: aprender Pulso de Fragua (20 monedas)';
    } else if (target?.kind === 'save-cabin') {
      hint = 'Cabaña de basalto  ·  Espacio / ✦: entrar';
    } else if (target?.kind === 'workshop') {
      hint = 'Herrería de la cantera  ·  Espacio / ✦: entrar';
    } else if (target?.kind === 'volcano') {
      hint = 'Cámara del Fuego  ·  Espacio: entrar';
    } else if (target?.kind === 'portal') {
      hint = getVillageProgress().fireFragmentObtained
        ? 'Portal al Desierto  ·  Espacio: cruzar'
        : 'El portal necesita el fragmento de las Tierras del Fuego.';
    } else if (FIRE_CACHES.some(cache => this.adventure.usedCacheRecoveries.includes(cache.id) &&
      Math.hypot(cache.x - this.playerFeet().x, cache.y - this.playerFeet().y) <= CACHE_ACTION_DISTANCE)) {
      hint = 'Arcón agotado · Puesto seguro';
    } else if (getVillageProgress().fireFragmentObtained) {
      hint = 'Con el fragmento, busca el portal del noreste.';
    } else if (this.adventure.forgePulseOwned) {
      hint = this.pulseReadyAt > this.time.now ? 'Pulso de Fragua · recargando'
        : 'Espacio / ✦: Pulso de Fragua';
    }
    if (this.hint.text !== hint) this.hint.setText(hint).setVisible(hint.length > 0);
  }

  private say(message: string, duration = 3600): void {
    this.notice = message;
    this.noticeUntil = this.time.now + duration;
  }

  private setEnergy(energy: number): void {
    setVillageEnergy(energy);
    this.registry.set('arkanis.player.energy', energy);
    this.ui.updateEnergy(energy);
  }

  /** World-to-HUD loot animation: each awarded tile travels from the chest
   * to the fixed inventory marker. The authoritative count is updated at once;
   * visual effects never grant or consume tiles. */
  private animateCacheLoot(cache: FireCache): void {
    const camera = this.cameras.main;
    const originX = camera.width * camera.originX;
    const originY = camera.height * camera.originY;
    const startX = camera.x + originX + (cache.x * WORLD_SCALE - camera.scrollX - originX) * camera.zoom;
    const startY = camera.y + originY + ((cache.y - CACHE_OPEN_HEIGHT * 0.55) * WORLD_SCALE - camera.scrollY - originY) * camera.zoom;
    for (let i = 0; i < cache.units; i++) {
      const tile = this.add.image(startX, startY, TILE_ART)
        .setDisplaySize(78, 38).setScrollFactor(0).setDepth(1300).setAlpha(0);
      this.ui.showOnUiCamera(tile);
      const travel = { t: 0 };
      this.tweens.add({
        targets: travel, t: 1, duration: 720, delay: i * 145, ease: 'Sine.easeInOut',
        onStart: () => tile.setAlpha(1),
        onUpdate: () => {
          const t = travel.t;
          tile.setPosition(Phaser.Math.Linear(startX, HUD_TILE_X, t),
            Phaser.Math.Linear(startY, HUD_TILE_Y, t) - Math.sin(Math.PI * t) * 114);
          tile.setDisplaySize(Phaser.Math.Linear(78, 39, t), Phaser.Math.Linear(38, 19, t));
          tile.setAngle(Math.sin(Math.PI * t) * (i % 2 ? -14 : 14));
        },
        onComplete: () => {
          tile.destroy();
          this.tweens.killTweensOf(this.tileHudIcon);
          this.tileHudIcon.setDisplaySize(52, 25);
          this.tweens.add({
            targets: this.tileHudIcon, displayWidth: 39, displayHeight: 19, duration: 220,
            ease: 'Back.easeOut'
          });
        }
      });
    }
  }

  private performAction(): void {
    const target = this.nearestTarget();
    if (target?.kind === 'forge') {
      const result = buyFireForgePulse(this.adventure);
      if (result === 'short') this.say(`Pulso de Fragua · Te faltan ${FIRE_PULSE_FORGE.price - getCoinBalance()} monedas.`);
      else if (result === 'owned') this.say('Ya conoces el Pulso de Fragua.');
      else this.say('Pulso de Fragua aprendido · Apunta y pulsa Espacio / ✦ para apartar al vigilante.', 5200);
      return;
    }
    if (target?.kind === 'cache') {
      if (collectFireCache(this.adventure, target.cache)) {
        this.cacheSprites.get(target.cache.id)?.setTexture(CACHE_OPEN_ART)
          .setDisplaySize(CACHE_WIDTH * WORLD_SCALE, CACHE_OPEN_HEIGHT * WORLD_SCALE);
        this.animateCacheLoot(target.cache);
        if (target.cache.rest) this.setEnergy(100);
        this.say(`+${target.cache.units} losetas de escarcha${target.cache.rest ? ' · Puesto seguro' : ''}`);
      } else if (useFireCacheRecovery(this.adventure, target.cache, getVillageProgress().energy)) {
        this.setEnergy(100);
        this.say('Energía recuperada · Has usado la última recarga del arcón');
      } else if (hasFireCacheRecovery(this.adventure, target.cache)) {
        this.say('Ya tienes toda la energía. La recarga sigue disponible.');
      } else {
        this.say('Arcón agotado · Puesto seguro');
      }
      return;
    }
    if (target?.kind === 'tile') {
      if (!placeFireTile(this.adventure, target.tile)) {
        this.say(this.adventure.tiles <= 0
          ? 'No te quedan losetas. Busca los arcones en el mapa.'
          : 'Busca un tramo de grieta que puedas cubrir desde suelo firme.');
        return;
      }
      this.addFrostTile(target.tile);
      const flash = this.add.circle(target.tile.x * WORLD_SCALE, target.tile.y * WORLD_SCALE, 16, 0xadf1ff, 0.58)
        .setDepth(this.player.depth - 1);
      this.ui.ignoreWorldObject(flash);
      this.tweens.add({ targets: flash, scale: 3, alpha: 0, duration: 360, onComplete: () => flash.destroy() });
      this.say('Paso protegido. Pisa la loseta; el resto de la lava todavía quema.', 1700);
      return;
    }
    if (target?.kind === 'save-cabin') {
      this.enterInterior('FireSaveCabinScene');
      return;
    }
    if (target?.kind === 'workshop') {
      this.enterInterior('FireWorkshopScene');
      return;
    }
    if (target?.kind === 'volcano') {
      this.leaveFor('FireVolcanoScene');
      return;
    }
    if (target?.kind === 'portal') {
      if (getVillageProgress().fireFragmentObtained) this.leaveFor('WorldMapScene', { startAtMap: true, destination: 'desert' });
      else this.say('Consigue el fragmento del volcán antes de cruzar.');
      return;
    }
    if (this.adventure.forgePulseOwned) this.castForgePulse();
    else this.noticeUntil = 0;
  }

  private castForgePulse(): void {
    if (this.time.now < this.pulseReadyAt) return;
    this.pulseReadyAt = this.time.now + FIRE_PULSE_COOLDOWN_MS;
    const feet = this.playerFeet();
    const safe = (point: {x:number;y:number}): boolean =>
      isFireLandsWalkable(point.x * WORLD_SCALE, point.y * WORLD_SCALE) && !isFireLavaCrack(point.x, point.y);
    for (const guardian of this.guardians) repelGuardian(guardian.state, feet, this.aim, safe);
    const fx = this.add.graphics().setPosition(feet.x * WORLD_SCALE, feet.y * WORLD_SCALE).setDepth(this.player.depth + 1);
    this.ui.ignoreWorldObject(fx);
    const angle = Math.atan2(this.aim.y, this.aim.x);
    const wave = { t: 0 };
    this.tweens.add({ targets: wave, t: 1, duration: 330, ease: 'Cubic.easeOut',
      onUpdate: () => {
        fx.clear();
        const radius = (8 + (FORGE_PULSE_RADIUS - 8) * wave.t) * WORLD_SCALE;
        const arc = (r: number, width: number, color: number, alpha: number) => {
          fx.lineStyle(width, color, alpha * (1 - 0.75 * wave.t));
          fx.beginPath();
          fx.arc(0, 0, r, angle - FORGE_PULSE_HALF_ANGLE, angle + FORGE_PULSE_HALF_ANGLE);
          fx.strokePath();
        };
        arc(radius, 8, 0xff7c39, 0.34);
        arc(radius, 2.5, 0xffdc98, 0.95);
        arc(radius * 0.74, 3, 0xc57944, 0.6);
        for (let i = 0; i < 13; i++) {
          const a = angle + (i / 12 * 2 - 1) * FORGE_PULSE_HALF_ANGLE;
          const d = radius * (0.6 + (i % 4) * 0.13);
          fx.fillStyle(i % 2 ? 0xffe6a3 : 0xe87834, 1 - wave.t);
          fx.fillCircle(Math.cos(a) * d, Math.sin(a) * d, 1.4 + (i % 3) * 0.4);
        }
      }, onComplete: () => fx.destroy()
    });
  }

  private enterInterior(key: 'FireWorkshopScene' | 'FireSaveCabinScene'): void {
    this.transitioning = true;
    this.player.stop();
    this.cameras.main.once('camerafadeoutcomplete', () => {
      // Sleep, do not stop: guardians, NPC positions, camera, bridge state,
      // opened/safe caches and all of the exterior's state are left in place.
      this.events.once(Phaser.Scenes.Events.WAKE, () => {
        this.transitioning = false;
        this.mapRequested = this.actionRequested = false;
        Object.values(this.cursors).forEach(key => key.reset());
        for (const d of ['left','right','up','down'] as const) this.ui.touchDirections[d] = false;
        this.ui.consumeShootRequest();
        this.noticeUntil = 0;
        this.updateAdventureHud();
        this.cameras.main.fadeIn(280, 24, 12, 9);
      });
      this.scene.sleep();
      this.scene.launch(key, { characterId: this.characterId });
    });
    this.cameras.main.fadeOut(220, 24, 12, 9);
  }

  private leaveFor(key: string, options: Record<string, unknown> = {}): void {
    this.transitioning = true;
    this.player.anims.stop();
    this.cameras.main.fadeOut(320, 17, 7, 4);
    this.cameras.main.once('camerafadeoutcomplete', () =>
      this.scene.start(key, { characterId: this.characterId, ...options })
    );
  }

  private checkDamageTile(time: number): void {
    const { x, y } = this.playerFeet();
    if (!damagingFireFissure(this.adventure, x, y)) return;
    this.takeWorldDamage(time, FIRE_DAMAGE_AMOUNT, '¡Suelo ardiente! Aléjate o pisa únicamente la loseta.');
  }

  private takeWorldDamage(time: number, amount: number, message: string): void {
    if (this.gameOver || this.transitioning || time - this.lastDamageAt < FIRE_DAMAGE_COOLDOWN_MS) return;
    this.lastDamageAt = time;
    const energy = Math.max(0, getVillageProgress().energy - amount);
    this.setEnergy(energy);
    this.cameras.main.shake(150, 0.004);
    this.player.setTint(0xff5544);
    this.time.delayedCall(150, () => {
      if (this.player.active) this.player.clearTint();
    });
    this.say(message, 1600);
    if (energy > 0) return;

    this.gameOver = true;
    this.player.stop();
    (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0);
    this.time.delayedCall(220, () => {
      this.scene.launch('GameOverScene', { characterId: this.characterId, sourceSceneKey: 'FireLandsScene' });
      this.scene.pause();
    });
  }

  private playerTexture(key: string): string {
    return `fire-lands-player-${this.characterId}-${key}`;
  }

  private walkAnimation(facing: Facing): string {
    return `fire-lands-walk-${this.characterId}-${facing}`;
  }

  private createPlayer(): void {
    const makeAnimation = (key: Facing, frames: string[]): void => {
      const animationKey = this.walkAnimation(key);
      if (this.anims.exists(animationKey)) return;

      this.anims.create({
        key: animationKey,
        frames: frames.map((frame) => ({ key: this.playerTexture(frame) })),
        frameRate: key === 'side' ? 8 : 6,
        repeat: -1
      });
    };

    makeAnimation('down', ['down1', 'down', 'down2', 'down']);
    makeAnimation('side', [
      'side1', 'side', 'side2', 'side'
    ]);
    makeAnimation('up', ['up1', 'up', 'up2', 'up']);

    const returnPoint = this.returningFromSaveCabin ? FIRE_SAVE_CABIN_EXIT : this.returning ? FIRE_VOLCANO_RETURN : undefined;
    const start = returnPoint
      ? { x: returnPoint.x * WORLD_SCALE, y: returnPoint.y * WORLD_SCALE - FOOT_OFFSET_Y }
      : PLAYER_START;
    this.player = this.physics.add.sprite(start.x, start.y, this.playerTexture('side'));
    const size = PLAYER_SIZE * getCharacterDisplayScale(this.characterId);
    if (this.characterId === 'manel' || this.characterId === 'cintia') {
      this.player.setOrigin(0.5, 0.94 - FOOT_OFFSET_Y / size);
    }
    this.player
      .setDisplaySize(size, size)
      .setDepth(start.y + FOOT_OFFSET_Y)
      .setCollideWorldBounds(true);

    (this.player.body as Phaser.Physics.Arcade.Body)
      .setSize(28, 24)
      .setOffset(18, 36);
  }

}
