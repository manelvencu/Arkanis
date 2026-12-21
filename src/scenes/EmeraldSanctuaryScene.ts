import { addJewelShard, preloadJewelShard } from '../jewelShardArt';
import { createMagicTouchButton, preloadMagicTouchControls, bindMagicTouchFeedback, type MagicTouchKind } from '../magicTouchControls';
import { raisedTouchY } from '../touchControlLayout';
import { onTouchControlsHidden } from '../touchControlVisibility';
import { createAdventureHeader, preloadAdventureHeader } from '../adventureHud';
import { characters } from '../gameData';
import * as Phaser from 'phaser';
import { getCharacterAssets, getCharacterDisplayScale } from '../characterAssets';
import type { CharacterId } from '../gameData';
import { getVillageProgress } from '../villageProgress';
import { EmeraldMosaicBoard, EMERALD_MOSAIC_KEY } from '../emeraldMosaicBoard';
import {
  isSanctuaryWalkable, SANCTUARY_MAP, SANCTUARY_ORIGIN, SANCTUARY_POINTS,
  SANCTUARY_TILE, sanctuaryPoint, type SanctuaryAction
} from '../emeraldSanctuary';

const PATH = './assets/world/emerald-sanctuary';
const W = 1920, H = 1080;
const C = SANCTUARY_TILE;
const MOVE_SPEED = 233;
const ACTION_RADIUS = 62;
const PALE = 0xffe6af;
const AQUA = 0x7ffcce;
const FRAME = 0xc98e4c;
const ACTIONS = ['A', 'E'] as const;
const PROPS = ['wheel', 'sun-wheel', 'moon-wheel', 'altar', 'pillar', 'planter'] as const;
const TEXTURES = ['sandstone', 'water', 'masonry', ...PROPS] as const;
const PROP_FOR = { W: 'wheel', B: 'sun-wheel', C: 'moon-wheel', A: 'altar' } as const;
const CUSTODIANS = [
  { id: 'tide-priest', name: 'Nerio, el oficiante de las mareas', col: 13, row: 9, size: 102 },
  { id: 'reef-guardian', name: 'Liria, la guardiana del arrecife', col: 20, row: 7, size: 102 },
  { id: 'pearl-keeper', name: 'Talasa, la guardiana de las perlas', col: 2, row: 6, size: 108 }
] as const;
type Custodian = typeof CUSTODIANS[number];
type Nearby = { action: SanctuaryAction; npc?:never } | { action?:never; npc: Custodian };

type Facing = 'down' | 'up' | 'side';
type Direction = 'left' | 'right' | 'up' | 'down';
type BufferedKey = Direction | 'action' | 'exit';
type SanctuaryData = { characterId?: CharacterId };

/** A room-sized, overhead puzzle. Drawn geometry, navigable geometry and tests
 * share a single floor plan; the water never masks a supposed route. */
export class EmeraldSanctuaryScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private claimed = false;
  private board?: EmeraldMosaicBoard;
  private feet = new Phaser.Math.Vector2();
  private avatar!: Phaser.GameObjects.Image;
  private avatarShadow!: Phaser.GameObjects.Ellipse;
  private facing: Facing = 'down';
  private flipped = false;
  private walkClock = 0;
  private water!: Phaser.GameObjects.TileSprite;
  private custodians: Array<Phaser.GameObjects.Sprite> = [];
  private heroCursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private movementKeys?: Record<'A' | 'D' | 'W' | 'S' | 'E' | 'ENTER' | 'ESC', Phaser.Input.Keyboard.Key>;
  private touch = new Map<number, Direction>();
  private buffered = new Set<BufferedKey>();
  private touchAction = false;
  private status!: Phaser.GameObjects.Text;
  private actionLabel!: Phaser.GameObjects.Text;
  private shard!: Phaser.GameObjects.Image;
  private targetRing!: Phaser.GameObjects.Graphics;
  private flavor = '';
  private flavorUntil = 0;
  private leaving = false;

  constructor() { super('EmeraldSanctuaryScene'); }

  init(data: SanctuaryData = {}): void {
    this.characterId = data.characterId ?? 'tiana';
    this.claimed = getVillageProgress().seaFragmentObtained;
    this.board = undefined;
    this.feet.set(SANCTUARY_POINTS.S.x, SANCTUARY_POINTS.S.y);
    this.leaving = false;
    this.facing = 'down';
    this.flipped = false;
    this.walkClock = 0;
    this.flavor = '';
    this.flavorUntil = 0;
    this.custodians = [];
    this.touch.clear();
    this.buffered.clear();
    this.touchAction = false;
  }

  preload(): void {
    preloadAdventureHeader(this);
    preloadMagicTouchControls(this);
    for (const texture of TEXTURES) {
      this.load.image(`sanctuary-${texture}`, `${PATH}/${texture}.webp`);
    }
    for (const [pose, path] of Object.entries(getCharacterAssets(this.characterId))) {
      this.load.image(this.avatarKey(pose), path);
    }
    preloadJewelShard(this, 'sea');
    this.load.image(EMERALD_MOSAIC_KEY, `${PATH}/mosaic.webp`);
    for (const npc of CUSTODIANS) {
      this.load.spritesheet(`sanctuary-npc-${npc.id}`, `${PATH}/npcs/${npc.id}.webp`, { frameWidth:384,frameHeight:384 });
    }
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#071c20');
    this.cameras.main.fadeIn(520, 3, 18, 19);
    this.paintTemple();
    this.paintProps();
    this.paintCustodians();
    this.avatarShadow = this.add.ellipse(this.feet.x, this.feet.y, 36, 12, 0x061614, 0.46);
    this.avatar = this.add.image(this.feet.x, this.feet.y, this.avatarKey('down')).setOrigin(0.5, 0.81);
    this.pose('down');
    this.targetRing = this.add.graphics().setDepth(16);
    this.buildHud();
    this.setupInput();
    this.board=new EmeraldMosaicBoard(this,()=>{
      this.board?.hide();
      this.touch.clear();
      this.touchAction=false;
    },()=>this.leave('EmeraldJewelRevealScene'));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.board?.hide());
    this.shard.setVisible(false);
    this.say(this.claimed ? 'El portador ya guarda el fragmento del Mar Esmeralda.' :
      'Los guardianes custodian el tablero de corrientes. Acércate al altar.', 4400);
    this.updateHint();
  }

  update(time: number, delta: number): void {
    if (this.leaving) return;
    this.water.tilePositionX += delta * 0.012;
    this.water.tilePositionY += delta * 0.006;
    this.shard.y = SANCTUARY_POINTS.A.y - 38 + 4 * Math.sin(time / 430);
    this.shard.setVisible(!this.claimed && !!this.board?.solved);
    for (let i=0;i<this.custodians.length;i++) {
      const sprite = this.custodians[i];
      const npc = CUSTODIANS[i];
      const phase = time / (i === 1 ? 740 : 930) + i * 0.53;
      sprite.setFrame(Math.sin(phase) > 0.26 ? 1 : 0);
      if (i===1) sprite.y = sanctuaryPoint(npc.col,npc.row).y - 2 + 2.8 * Math.sin(phase);
    }

    const cursors = this.heroCursors;
    const keys = this.movementKeys;
    const queued = new Set(this.buffered);
    this.buffered.clear();
    if(this.board?.isOpen){
      if(queued.has('exit')) this.board.hide();
      else if(queued.has('left')) this.board.moveByKey('left');
      else if(queued.has('right')) this.board.moveByKey('right');
      else if(queued.has('up')) this.board.moveByKey('up');
      else if(queued.has('down')) this.board.moveByKey('down');
      else if(queued.has('action')) this.board.actionByKey();
      this.touch.clear(); this.touchAction=false;
      return;
    }
    const signals = [...this.touch.values()];
    if (queued.has('exit')) { this.returnToVoyage(); return; }
    const action = this.touchAction || queued.has('action');
    this.touchAction = false;
    if (action) this.performAction();
    if (this.leaving || this.board?.isOpen) return;

    const dx = Number(!!(cursors?.right.isDown || keys?.D.isDown || signals.includes('right')))
      - Number(!!(cursors?.left.isDown || keys?.A.isDown || signals.includes('left')));
    const dy = Number(!!(cursors?.down.isDown || keys?.S.isDown || signals.includes('down')))
      - Number(!!(cursors?.up.isDown || keys?.W.isDown || signals.includes('up')));
    if (dx || dy) {
      const dt = Math.min(delta, 48) / 1000;
      const v = MOVE_SPEED * dt / Math.hypot(dx, dy);
      const oldX = this.feet.x, oldY = this.feet.y;
      // Axis-separated continuous motion in short steps respects narrow causeways.
      const steps = Math.max(1, Math.ceil(v / 3));
      for (let i = 0; i < steps; i++) {
        const x = this.feet.x + dx * v / steps;
        const y = this.feet.y + dy * v / steps;
        if (isSanctuaryWalkable(x, this.feet.y)) this.feet.x = x;
        if (isSanctuaryWalkable(this.feet.x, y)) this.feet.y = y;
      }
      this.facing = Math.abs(dx) >= Math.abs(dy) ? 'side' : dy < 0 ? 'up' : 'down';
      this.flipped = this.facing === 'side' && dx < 0;
      if (Math.hypot(this.feet.x - oldX, this.feet.y - oldY) > 0.08) {
        this.walkClock += dt * 10;
        this.pose(this.facing + (Math.floor(this.walkClock) % 4 === 1 ? '1' :
          Math.floor(this.walkClock) % 4 === 3 ? '2' : ''));
      } else this.pose(this.facing);
    } else {
      this.walkClock = 0;
      this.pose(this.facing);
    }
    this.avatarShadow.setPosition(this.feet.x, this.feet.y + 1).setDepth(this.feet.y);
    this.avatar.setPosition(this.feet.x, this.feet.y).setDepth(this.feet.y + 2).setFlipX(this.flipped);
    this.updateHint();
  }

  private avatarKey(pose: string): string { return `emerald-temple-hero-${this.characterId}-${pose}`; }
  private pose(pose: string): void {
    const key = this.avatarKey(pose);
    if (this.avatar.texture.key !== key) this.avatar.setTexture(key);
    const size = 94 * getCharacterDisplayScale(this.characterId);
    this.avatar.setDisplaySize(size, size);
  }

  private paintTemple(): void {
    const ox = SANCTUARY_ORIGIN.x, oy = SANCTUARY_ORIGIN.y;
    const bw = SANCTUARY_MAP[0].length * C, bh = SANCTUARY_MAP.length * C;
    const border = this.add.graphics();
    border.fillStyle(0x020e12, 0.9).fillRoundedRect(ox - 26, oy - 16, bw + 52, bh + 38, 28);
    border.lineStyle(3, FRAME, 0.62).strokeRoundedRect(ox - 13, oy - 11, bw + 26, bh + 22, 18);
    this.water = this.add.tileSprite(ox, oy, bw, bh, 'sanctuary-water').setOrigin(0).setTileScale(0.68);
    const floorEdges = this.add.graphics().setDepth(4);
    const allBridges = 'lmh';
    for (let row = 0; row < SANCTUARY_MAP.length; row++) {
      const tiles = SANCTUARY_MAP[row];
      for (let column = 0; column < tiles.length;) {
        const at = (col: number) => {
          const t = tiles[col];
          if (t === undefined || allBridges.includes(t) || t === '~') return '';
          return t === '#' ? 'masonry' : 'sandstone';
        };
        const material = at(column);
        if (!material) { column++; continue; }
        let end = column + 1;
        while (at(end) === material) end++;
        const x = ox + column * C, y = oy + row * C, width = (end - column) * C;
        this.add.tileSprite(x, y, width, C, `sanctuary-${material}`)
          .setOrigin(0).setDepth(2).setTileScale(0.64).setTilePosition(x - ox, y - oy);
        column = end;
      }
      for (let column = 0; column < tiles.length; column++) {
        const tile = tiles[column], x = ox + column * C, y = oy + row * C;
        if (allBridges.includes(tile)) {
          this.paintBridge(tile, column, x, y);
          continue;
        }
        if (tile === '#' || tile === '~') continue;
        // Wet boundary is painted only along real walkable shore outlines.
        const edges = [
          [column - 1, row, x, y, x, y + C],
          [column + 1, row, x + C, y, x + C, y + C],
          [column, row - 1, x, y, x + C, y],
          [column, row + 1, x, y + C, x + C, y + C]
        ];
        for (const [nextC, nextR, ax, ay, bx, by] of edges) {
          const neighbor = SANCTUARY_MAP[nextR]?.[nextC];
          if (neighbor !== '~') continue;
          floorEdges.lineStyle(5, 0x143032, 0.75).lineBetween(ax, ay, bx, by);
          floorEdges.lineStyle(1.6, PALE, 0.55).lineBetween(ax, ay, bx, by);
        }
      }
    }

    const decoration = this.add.graphics().setDepth(6);
    decoration.lineStyle(2, 0xa59c69, 0.33).strokeRoundedRect(ox + 14, oy + 14, bw - 28, bh - 28, 12);
    decoration.lineStyle(2, 0x102627, 0.95).strokeRoundedRect(ox + 20, oy + 20, bw - 40, bh - 40, 12);
    // Mosaic channel marks echo the three symbols found on the valves.
    for (const path of [
      [[11,10],[11,8],[9,8],[9,9]],
      [[18,6],[20,6],[20,8],[18,8]],
      [[2,3],[2,5],[4,5]],
      [[11,1],[9,1],[9,3],[13,3],[13,1],[11,1]]
    ]) {
      decoration.lineStyle(3, 0x364b3e, 0.43).beginPath();
      path.forEach(([col,row],idx) => {
        const px = ox + (col + 0.5) * C, py = oy + (row + 0.5) * C;
        if (idx === 0) decoration.moveTo(px,py); else decoration.lineTo(px,py);
      });
      decoration.strokePath();
    }
  }

  private paintBridge(tile: string, column: number, x: number, y: number): void {
    const vertical = tile === 'm' || column === 11 && tile === 'l';
    this.add.tileSprite(x, y, C, C, 'sanctuary-sandstone')
      .setOrigin(0).setDepth(3).setTileScale(0.55).setTint(tile === 'h' ? 0xb9c8b9 : 0xe7d2a0);
    const etched = this.add.graphics().setDepth(5);
    etched.lineStyle(3, 0x314d46, 0.74).strokeRoundedRect(x+2,y+2,C-4,C-4,5);
    etched.lineStyle(1, 0xf6e3af, 0.54).strokeRoundedRect(x+6,y+6,C-12,C-12,5);
    if (vertical) {
      etched.lineStyle(2, 0x406462, 0.78).lineBetween(x+17,y+2,x+17,y+C-2).lineBetween(x+C-17,y+2,x+C-17,y+C-2);
    } else {
      etched.lineStyle(2, 0x406462, 0.78).lineBetween(x+2,y+17,x+C-2,y+17).lineBetween(x+2,y+C-17,x+C-2,y+C-17);
    }
    etched.fillStyle(tile === 'l' ? 0x91e8e1 : tile === 'm' ? 0x8dbcd8 : 0xf6d887, 0.78)
      .fillCircle(x+C/2,y+C/2,4.4);
  }

  private paintProps(): void {
    for (const action of ['W', 'B', 'C', 'A'] as const) {
      const point = SANCTUARY_POINTS[action];
      const isAltar = action === 'A';
      this.add.ellipse(point.x, point.y + 1, isAltar ? 97 : 71, 22, 0x123224, 0.46).setDepth(point.y-1);
      const prop = this.add.image(point.x, point.y + 3, `sanctuary-${PROP_FOR[action]}`).setOrigin(0.5,1);
      const width = isAltar ? 125 : 94;
      prop.setDisplaySize(width, width * prop.height / prop.width).setDepth(point.y);
      const symbol = action === 'W' ? '≋' : action === 'B' ? '☀' : action === 'C' ? '☾' : '';
      if (symbol) {
        this.add.text(point.x, point.y + 15, symbol, {
          fontFamily: 'Georgia, serif', fontSize: '28px', color: '#fff2be', stroke: '#23413b', strokeThickness: 6
        }).setOrigin(0.5).setDepth(point.y+1);
      }
    }

    const temples = [
      { col: 9, row: 1 }, { col: 13, row: 1 }, { col: 9, row: 3 }, { col: 13, row: 3 },
      { col: 2, row: 2 }, { col: 4, row: 4 }, { col: 20, row: 5 }, { col: 21, row: 8 },
      { col: 9, row: 10 }, { col: 14, row: 10 }
    ];
    temples.forEach(({col,row}, index) => {
      const x = SANCTUARY_ORIGIN.x + (col + 0.5)*C, y = SANCTUARY_ORIGIN.y + (row + 0.45)*C;
      const decoration = this.add.image(x,y,`sanctuary-${index % 3 < 2 ? 'pillar' : 'planter'}`).setOrigin(0.5,1);
      const size = index < 4 ? 61 : 52;
      decoration.setDisplaySize(size, size * decoration.height / decoration.width).setDepth(y-3);
    });

    const a = SANCTUARY_POINTS.A;
    this.shard = addJewelShard(this, 'sea', a.x, a.y - 38, 90).setDepth(a.y+2);
    const exit = SANCTUARY_POINTS.E;
    const threshold = this.add.graphics().setDepth(7);
    threshold.fillStyle(0x173b38,0.78).fillRoundedRect(exit.x-29,exit.y-22,58,43,9);
    threshold.lineStyle(2,0xa9d9b4,0.86).strokeRoundedRect(exit.x-29,exit.y-22,58,43,9);
    threshold.lineStyle(3,0xe5edb8,0.91).lineBetween(exit.x,exit.y-10,exit.x,exit.y+10)
      .lineBetween(exit.x-8,exit.y+2,exit.x,exit.y+10).lineBetween(exit.x+8,exit.y+2,exit.x,exit.y+10);
  }

  private paintCustodians(): void {
    this.custodians = CUSTODIANS.map(npc=>{
      const at = sanctuaryPoint(npc.col,npc.row);
      this.add.ellipse(at.x,at.y+1,36,11,0x0b241e,0.44).setDepth(at.y);
      return this.add.sprite(at.x,at.y,`sanctuary-npc-${npc.id}`,0).setOrigin(0.5,0.94)
        .setDisplaySize(npc.size,npc.size).setDepth(at.y+1);
    });
  }

  private buildHud(): void {
    const hud = this.add.graphics().setDepth(4000);
    const header = createAdventureHeader(this,characters.find(c=>c.id===this.characterId)?.name??'');
    header.updateStatus('TEMPLO DE LAS MAREAS');
    hud.fillStyle(0x071c20,0.99).fillRoundedRect(219,1000,1482,60,14);
    hud.lineStyle(2,FRAME,0.56).strokeRoundedRect(219,1000,1482,60,14);
    const text = (x:number,y:number,value:string,size:number,color='#f5e1b4') => this.add.text(x,y,value,{
      fontFamily:'Georgia, serif', fontSize:`${size}px`, color, resolution:1
    }).setDepth(4001);
    this.status = text(W/2,1028,'',24).setOrigin(0.5).setAlign('center');
    this.actionLabel = text(W/2,970,'',25,'#b3fae5').setOrigin(0.5)
      .setBackgroundColor('#102c30').setPadding(13,5,13,5);
    const returnButton = text(W-155,134,'←  Volver a la balsa',24).setOrigin(1,0.5)
      .setBackgroundColor('#21403c').setPadding(15,9,15,9).setInteractive({useHandCursor:true});
    returnButton.on('pointerdown',() => { if(!this.board?.isOpen)this.returnToVoyage(); });
  }

  private setupInput(): void {
    const keyboard = this.input.keyboard;
    const bindings: Array<{ key: Phaser.Input.Keyboard.Key; down: () => void }> = [];
    if (keyboard) {
      this.heroCursors = keyboard.createCursorKeys();
      this.movementKeys = keyboard.addKeys('A,D,W,S,E,ENTER,ESC') as typeof this.movementKeys;
      const bind = (key: Phaser.Input.Keyboard.Key | undefined, command: BufferedKey) => {
        if (!key) return;
        // A very quick tap can deliver down/up within one frame. Preserve
        // the key-down event instead of losing it to Key.onUp / JustDown.
        const down = () => this.buffered.add(command);
        key.on('down', down);
        bindings.push({key,down});
      };
      bind(this.heroCursors.space, 'action');
      bind(this.movementKeys?.E, 'action');
      bind(this.movementKeys?.ENTER, 'action');
      bind(this.movementKeys?.ESC, 'exit');
      for(const direction of ['left','right','up','down'] as const) bind(this.heroCursors[direction],direction);
    }
    if (this.sys.game.device.input.touch) {
      this.input.addPointer(2);
      const addButton = (x:number,y:number,kind:MagicTouchKind,callback:(p:Phaser.Input.Pointer)=>void) => {
        const base = createMagicTouchButton(this,x,raisedTouchY(y),78,kind).setDepth(4010);
        bindMagicTouchFeedback(base,kind);
        base.on('pointerdown',callback);
      };
      addButton(73,907,'left',p=>this.touch.set(p.id,'left'));
      addButton(158,907,'right',p=>this.touch.set(p.id,'right'));
      addButton(115,835,'up',p=>this.touch.set(p.id,'up'));
      addButton(115,979,'down',p=>this.touch.set(p.id,'down'));
      addButton(1801,922,'action',()=>{ this.touchAction = true; });
    }
    const release = (p:Phaser.Input.Pointer) => { this.touch.delete(p.id); };
    const clear = () => { this.touch.clear(); this.buffered.clear(); this.touchAction = false; };
    onTouchControlsHidden(this, () => { this.touch.clear(); this.touchAction = false; });
    this.input.on('pointerup',release);
    this.input.on('pointerupoutside',release);
    this.game.events.on(Phaser.Core.Events.BLUR,clear);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
      this.input.off('pointerup',release);
      this.input.off('pointerupoutside',release);
      this.game.events.off(Phaser.Core.Events.BLUR,clear);
      bindings.forEach(({key,down})=>key.off('down',down));
      clear();
    });
  }

  private nearby(): Nearby | undefined {
    const options: Array<{ target: Nearby; d:number }> = ACTIONS.map(action=>{
      const point = SANCTUARY_POINTS[action];
      return {target:{action},d:Phaser.Math.Distance.Between(this.feet.x,this.feet.y,point.x,point.y)};
    });
    for (const npc of CUSTODIANS) {
      const point = sanctuaryPoint(npc.col,npc.row);
      options.push({target:{npc},d:Phaser.Math.Distance.Between(this.feet.x,this.feet.y,point.x,point.y)});
    }
    return options.filter(candidate=>candidate.d<ACTION_RADIUS).sort((a,b)=>a.d-b.d)[0]?.target;
  }

  private updateHint(): void {
    const target = this.nearby();
    const hints: Record<SanctuaryAction,string> = {
      A:this.claimed ? 'Fragmento recuperado' : 'Abrir el tablero de corrientes', E:'Volver al embarcadero'
    };
    this.actionLabel.setVisible(!!target);
    if (target) {
      const hint = target.npc ? `Hablar con ${target.npc.name}` : hints[target.action];
      this.actionLabel.setText(`${this.sys.game.device.input.touch ? '✦' : 'ESPACIO'}  ·  ${hint}`);
      const at = target.npc ? sanctuaryPoint(target.npc.col,target.npc.row) : SANCTUARY_POINTS[target.action];
      this.targetRing.clear().lineStyle(2,AQUA,0.7).strokeEllipse(at.x,at.y+4,53,22);
    } else this.targetRing.clear();
    const next = this.claimed ? 'La joya vuelve a brillar. El embarcadero sigue abierto.'
      : 'Cruza la pasarela central y examina el altar. Los guardianes conocen sus secretos.';
    this.status.setText(this.time.now < this.flavorUntil ? this.flavor : next);
  }

  private speak(npc: Custodian): void {
    const suggestions: Record<Custodian['id'],string> = {
      'tide-priest':'Nerio: La joya duerme bajo el altar. Devuelve cada pieza del mural a su lugar.',
      'reef-guardian':'Liria: Desliza una pieza vecina en el hueco; mira la imagen del relieve para orientarte.',
      'pearl-keeper':'Talasa: Empieza por las esquinas y recompón los bordes. No hay prisa.'
    };
    this.say(this.claimed ? `${npc.name.split(',')[0]}: Que las mareas lleven vuestra balsa hasta la Isla Perdida.` :
      suggestions[npc.id],5900);
  }

  private say(text:string,duration=2550): void {
    this.flavor = text;
    this.flavorUntil = this.time.now + duration;
  }

  private performAction(): void {
    const target = this.nearby();
    if (!target) { this.say('Acércate a un guardián, al altar o a la salida.'); return; }
    if (target.npc) { this.speak(target.npc); return; }
    if (target.action === 'E') { this.returnToVoyage(); return; }
    if (this.claimed) { this.say('El fragmento está a salvo en el portador.'); return; }
    this.openBoard();
  }

  private openBoard(): void {
    // The puzzle is foreground-only; walking stops while the board is open.
    this.touch.clear();
    this.touchAction=false;
    this.board?.show();
  }

  private returnToVoyage(): void { this.leave('EmeraldVoyageScene',{returnFromSanctuary:true}); }

  private leave(scene: string, data: Record<string, unknown> = {}): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(320,2,17,19);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,()=>
      this.scene.start(scene,{characterId:this.characterId,...data}));
  }
}
