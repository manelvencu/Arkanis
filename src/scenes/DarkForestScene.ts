import { getMachetePoseLayout } from '../machetePoseLayout';
import { registerAdventureMapPosition } from '../adventurePause';
import * as Phaser from 'phaser';
import { activateSaveTotem, getActiveSaveTotem } from '../adventureSaveTotem';
import { getCharacterAssets, getCharacterDisplayScale, getCharacterTrainingActionAssets } from '../characterAssets';
import {
  DARK_FOREST_WIDTH as WORLD_W, DARK_FOREST_HEIGHT as WORLD_H, FOREST_BACKGROUND_TILES,
  FOREST_BOARS, FOREST_BIRDS, FOREST_CAVES, FOREST_EXIT, FOREST_FINAL_GATE, FOREST_FRUIT,
  FOREST_GUARDIAN, FOREST_MONKEYS, FOREST_QUICKSAND, FOREST_SAVE_RETURN, FOREST_SAVE_TOTEM,
  FOREST_SPAWN, FOREST_SWAMP_BANKS, FOREST_SWAMP_STONES, FOREST_TORCHES, FOREST_WHIP,
  forestGroundAt, forestWalkable
} from '../darkForestCourse';
import { FOREST_FOOD_NAMES, getDarkForestProgress, guardianCanOpenCave, type ForestFood } from '../darkForestProgress';
import {
  FOREST_BOAR_HEALTH, FOREST_MONKEY_FLIGHT_MS, FOREST_MONKEY_RECOVERY_MS, FOREST_MONKEY_WARNING_MS,
  FOREST_TORCH_DURATION_MS, forestBladeReaches,
  forestCaveSillTouched, forestCaveReturn, forestGuardianTrailBlocked, forestMemoryTrailTouched,
  forestDistance as distance, forestUnit as unit, pickForestJump, type ForestPosition as Point
} from '../darkForestSurfaceRules';
import { characters, type CharacterId } from '../gameData';
import { bindMagicTouchFeedback, createMagicTouchButton } from '../magicTouchControls';
import { createPlayableUi, preloadPlayableUiAssets, type PlayableUiController } from '../playableSceneUi';
import { raisedTouchY } from '../touchControlLayout';
import { onTouchControlsHidden } from '../touchControlVisibility';
import { getVillageProgress, setVillageEnergy } from '../villageProgress';

const FONT = 'IM Fell English, Georgia, serif';
const ASSETS = ['gorilla', 'monkey', 'boar', 'bird', 'lamp', 'banana'] as const;
const PROPS = {
  stone: './assets/world/frozen-mountains/rock.webp',
  tree: './assets/environment/tree-large-01.png',
  totem: './assets/world/lost-island/save-totem.svg',
  apple: './assets/world/dark-forest/red-apple.svg'
};
const CAVES: Record<string, ForestFood> = {
  goblin: 'duende', balance: 'balanza', melody: 'melodia', pairs: 'parejas',
  duende: 'duende', balanza: 'balanza', melodia: 'melodia', parejas: 'parejas'
};
const OFFERINGS: readonly { id: ForestFood; name: string; glyph: string }[] = [
  { id: 'duende', name: FOREST_FOOD_NAMES.duende, glyph: '◉' }, { id: 'balanza', name: FOREST_FOOD_NAMES.balanza, glyph: '◇' },
  { id: 'melodia', name: FOREST_FOOD_NAMES.melodia, glyph: '✦' }, { id: 'parejas', name: FOREST_FOOD_NAMES.parejas, glyph: '◆' }
];
const FOREST_PAINT = './assets/world/dark-forest/';
const GORILLA_ASIDE = {x:3376,y:365};
const GORILLA_OPEN = 'guardian:trail-open';
const MEMORY_TRAIL_RETURN = {x:3557,y:392};
const GUARDIAN_TRAIL_RETURN = {x:3491,y:408};
const DESIGN_W = 1920, DESIGN_H = 1080;
const FOG_W = 480, FOG_H = 270, FOG_KEY = 'dark-forest-vision-mask';
const WALK = 198;
const variant = (key: string) => 'forest-actor-' + key;
const patient = (p: Point) => ({ x: p.x, y: p.y });
const SWAMP_STONES = FOREST_SWAMP_STONES;
type Sand = typeof FOREST_QUICKSAND[number];
type Facing = 'side' | 'up' | 'down';
type Jump = { from: Point; target: Point; start: number; duration: number; fromSwamp: boolean };
type Monkey = {
  source: typeof FOREST_MONKEYS[number]; image: Phaser.GameObjects.Image; cue: Phaser.GameObjects.Text;
  start: number; next: number; target?: Point;
};
type Banana = { source: Point; target: Point; start: number; image: Phaser.GameObjects.Image };
type Boar = {
  source: typeof FOREST_BOARS[number]; image: Phaser.GameObjects.Image; cue: Phaser.GameObjects.Text;
  health: number; facing: Point; phase: 'walk' | 'warn' | 'charge' | 'rest';
  until: number; patrol: number; stunnedUntil: number;
};
type Bird = { source: typeof FOREST_BIRDS[number]; image: Phaser.GameObjects.Image; period: number; shift: number };
type SceneData = { characterId?: CharacterId; resumeAtSaveTotem?: boolean; fromTrial?: ForestFood; fromFinal?: boolean };

export class DarkForestScene extends Phaser.Scene {
  private characterId: CharacterId = 'tiana';
  private progress!: ReturnType<typeof getDarkForestProgress>;
  private fromTrial?: ForestFood;
  private returning = false;
  private fromFinal = false;
  private pos: Point = { x: 0, y: 0 };
  private safe: Point = { x: 0, y: 0 };
  private bank: Point = { x: 0, y: 0 };
  private aim: Point = { x: 0, y: -1 };
  private facing: Facing = 'up';
  private avatar!: Phaser.GameObjects.Image;
  private shadow!: Phaser.GameObjects.Ellipse;
  private lamp!: Phaser.GameObjects.Image;
  private lampHalo!: Phaser.GameObjects.Arc;
  private stoneArt: Phaser.GameObjects.Image[] = [];
  private stonesStarted = new Map<number, number>();
  private monkeys: Monkey[] = [];
  private bananas: Banana[] = [];
  private boars: Boar[] = [];
  private birds: Bird[] = [];
  private totemLight!: Phaser.GameObjects.Arc;
  private whipArt?: Phaser.GameObjects.Graphics;
  private pickups = new Map<string, Phaser.GameObjects.Container>();
  private caves = new Map<ForestFood, typeof FOREST_CAVES[number]>();
  private guardian?: Phaser.GameObjects.Image;
  private guardianShadow?: Phaser.GameObjects.Ellipse;
  private guardianMoving = false;
  private ui!: PlayableUiController;
  private hint!: Phaser.GameObjects.Text;
  private note!: Phaser.GameObjects.Text;
  private objectives!: Phaser.GameObjects.Text;
  private panel?: Phaser.GameObjects.Container;
  private fog!: Phaser.GameObjects.Image;
  private fogCanvas!: Phaser.Textures.CanvasTexture;
  private fogAt = { x: -999, y: -999, dx: 0, dy: 0 };
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private extra?: Record<string, Phaser.Input.Keyboard.Key>;
  private touchJump = false;
  private actionDown = false;
  private jumpDown = false;
  private jump?: Jump;
  private airborne = 0;
  private walkClock = 0;
  private hitGuard = 0;
  private leave = false;
  private swingStart = -1000;
  private swingHit = false;
  private swingAim: Point = { x: 0, y: -1 };
  private swingFacing: Facing = 'up';
  private bladeEffect!: Phaser.GameObjects.Graphics;
  private ropeEffect!: Phaser.GameObjects.Graphics;
  private sand?: { source: Sand; since: number; from: Point };
  private rescued?: { source: Sand; until: number };
  private sandImmuneUntil = 0;
  private toastUntil = 0;

  constructor() { super('DarkForestScene'); }

  init(data: SceneData = {}): void {
    this.characterId = data.characterId ?? 'tiana';
    this.fromTrial = data.fromTrial;
    this.fromFinal = !!data.fromFinal;
    this.returning = !!data.resumeAtSaveTotem;
    this.progress = getDarkForestProgress();
    this.pos = patient(FOREST_SPAWN);
    this.safe = patient(FOREST_SPAWN);
    this.bank = patient(FOREST_SPAWN);
    this.aim = { x: 0, y: -1 };
    this.facing = 'up';
    this.stoneArt = [];
    this.stonesStarted.clear();
    this.monkeys = []; this.bananas = []; this.boars = []; this.birds = [];
    this.pickups.clear(); this.caves.clear(); this.whipArt = undefined;
    this.guardian = undefined; this.guardianShadow = undefined; this.guardianMoving = false;
    this.jump = undefined; this.sand = undefined; this.rescued = undefined; this.panel = undefined;
    this.airborne = this.walkClock = this.hitGuard = this.sandImmuneUntil = this.toastUntil = 0;
    this.touchJump = this.actionDown = this.jumpDown = this.leave = this.swingHit = false;
    this.swingStart = -1000;
    this.fogAt = { x: -999, y: -999, dx: 0, dy: 0 };
  }

  preload(): void {
    preloadPlayableUiAssets(this);
    for (const { key, path } of FOREST_BACKGROUND_TILES) {
      if (!this.textures.exists(key)) this.load.image(key, path + '?v=forest-cave-mouths');
    }
    for (const a of ASSETS) {
      if (!this.textures.exists(variant(a))) this.load.image(variant(a), './assets/world/dark-forest/' + a + '.webp');
    }
    for (const { id } of FOREST_CAVES) {
      const key = variant('mouth-' + id);
      if (!this.textures.exists(key)) this.load.image(key, FOREST_PAINT + 'mouth-' + id + '.webp');
    }
    for (const step of [1,2,3]) {
      const key = variant('gorilla-step-' + step);
      if (!this.textures.exists(key)) this.load.image(key, FOREST_PAINT + 'gorilla-step-' + step + '.webp');
    }
    if (!this.textures.exists(variant('stone'))) this.load.image(variant('stone'), PROPS.stone);
    if (!this.textures.exists(variant('tree'))) this.load.image(variant('tree'), PROPS.tree);
    if (!this.textures.exists(variant('totem'))) this.load.svg(variant('totem'), PROPS.totem);
    if (!this.textures.exists(variant('apple'))) this.load.svg(variant('apple'), PROPS.apple);
    const id = this.characterId;
    for (const [pose, path] of Object.entries({ ...getCharacterAssets(id), ...getCharacterTrainingActionAssets(id) })) {
      if (pose.startsWith('push')) continue;
      if (!this.textures.exists(this.skin(pose))) this.load.image(this.skin(pose), path);
    }
    for (const direction of ['down', 'up', 'right']) for (const frame of [1, 2, 3]) {
      const pose = 'blade-' + direction + '-' + frame;
      if (!this.textures.exists(this.skin(pose)))
        this.load.image(this.skin(pose), './assets/world/lost-island/attack-' + id + '-' + direction + '-' + frame + '.webp');
    }
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#0d1d19').setBounds(0, 0, WORLD_W, WORLD_H).setZoom(1.43);
    for (const p of FOREST_BACKGROUND_TILES) this.add.image(p.x, p.y, p.key).setOrigin(0).setDepth(-100);
    FOREST_CAVES.forEach(c => { const key = CAVES[c.id]; if (key) this.caves.set(key, c); });
    const cave = this.fromTrial ? this.caves.get(this.fromTrial) : undefined;
    const completed = getVillageProgress().darkForestFragmentObtained;
    const spawn = this.returning ? FOREST_SAVE_RETURN : cave ? forestCaveReturn(cave,cave.approach) :
      this.fromFinal ? (completed ? FOREST_FINAL_GATE : this.guardianTrailOpen() ? MEMORY_TRAIL_RETURN : GUARDIAN_TRAIL_RETURN) : FOREST_SPAWN;
    this.pos = patient(spawn); this.safe = patient(spawn); this.bank = patient(spawn);
    this.decorate();
    this.shadow = this.add.ellipse(spawn.x, spawn.y, 52, 18, 0x091a14, .58);
    this.avatar = this.add.image(spawn.x, spawn.y, this.skin('up'));
    this.lamp = this.add.image(spawn.x, spawn.y, variant('lamp')).setDisplaySize(16, 26).setOrigin(.5,.8);
    this.lampHalo = this.add.circle(spawn.x, spawn.y, 16, 0xffc762, .14).setBlendMode(Phaser.BlendModes.ADD);
    this.bladeEffect = this.add.graphics();
    this.ropeEffect = this.add.graphics();
    this.paintHero(false);
    this.cameras.main.startFollow(this.shadow, true, .14, .14).centerOn(spawn.x, spawn.y);
    const name = characters.find(c => c.id === this.characterId)?.name ?? characters[0].name;
    registerAdventureMapPosition(this,()=>({x:this.pos.x/WORLD_W,y:this.pos.y/WORLD_H}));
    this.ui = createPlayableUi(this, this.characterId, name, getVillageProgress().energy, { carpetOwned: false });
    this.ui.updateStatus('EL BOSQUE OSCURO');
    this.fogCanvas = (this.textures.exists(FOG_KEY) ? this.textures.get(FOG_KEY) :
      this.textures.createCanvas(FOG_KEY, FOG_W, FOG_H)) as Phaser.Textures.CanvasTexture;
    this.fog = this.add.image(DESIGN_W/2, DESIGN_H/2, FOG_KEY).setScrollFactor(0)
      .setDisplaySize(DESIGN_W, DESIGN_H).setDepth(700);
    this.ui.showOnUiCamera(this.fog);
    this.hint = this.label(960, 990, 28, 1210);
    this.note = this.label(960, 908, 28, 1220).setColor('#ffe4ae');
    this.objectives = this.label(960, 148, 23, 1210);
    const jump = createMagicTouchButton(this, 1563, raisedTouchY(785), 102, 'jump').setScrollFactor(0).setDepth(1200);
    this.ui.showOnUiCamera(jump);
    bindMagicTouchFeedback(jump, 'jump');
    jump.on('pointerdown', () => { this.touchJump = true; });
    onTouchControlsHidden(this, () => { this.touchJump = false; });
    this.cursors = this.input.keyboard?.createCursorKeys();
    this.extra = this.input.keyboard?.addKeys('W,A,S,D,ENTER,ESC') as Record<string, Phaser.Input.Keyboard.Key> | undefined;
    const retry=()=>{
      this.leave=false; this.jump=undefined; this.airborne=0; this.sand=undefined; this.rescued=undefined;
      const t=this.progress.activeMs;
      this.sandImmuneUntil=t+1500; this.hitGuard=t+1900;
      this.pos=patient(this.safe); this.ropeEffect.clear(); this.bladeEffect.clear();
      this.actionDown=this.jumpDown=this.touchJump=false;
      this.swingStart=-1000; this.input.keyboard?.resetKeys();
      for(const d of ['left','right','up','down'] as const)this.ui.touchDirections[d]=false;
      this.ui.consumeShootRequest();
      for(const b of this.bananas)b.image.destroy(); this.bananas=[];
      for(const m of this.monkeys){m.target=undefined;m.next=t+1600;m.cue.setVisible(false);}
      this.avatar.clearTint().setAlpha(1);
      this.paintHero(false);this.cameras.main.centerOn(this.pos.x,this.pos.y);
      this.syncEnergy();this.paintFog(true);
    };
    this.events.on('adventure-retry',retry);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.events.off('adventure-retry',retry));
    this.paintFog(true);
    this.refreshObjective();
    if (this.returning) this.say('El tótem te devuelve al bosque. Puedes recuperar el látigo y las ofrendas donde los encontraste.', 5700);
    else if (this.fromTrial && this.progress.foods.has(this.fromTrial)) this.say('Ofrenda a salvo. Lleva las cuatro ante el gran guardián.', 3900);
    else if (this.fromFinal) this.say(getVillageProgress().darkForestFragmentObtained
      ? 'El guardián te deja seguir hasta la salida.' : 'El gran guardián espera junto al sendero.', 3500);
    else this.say('Sigue el sendero iluminado por tu lámpara. Explora las cuevas para reunir cuatro ofrendas.', 6000);
    this.cameras.main.fadeIn(520, 14, 28, 25);
  }

  private skin(key: string) { return 'forest-hero-' + this.characterId + '-' + key; }
  private label(x: number, y: number, size: number, depth: number) {
    const obj = this.add.text(x, y, '', { fontFamily: FONT, fontSize: size + 'px', color: '#f9edd4',
      backgroundColor: '#111f1be8', stroke: '#091814', strokeThickness: 2, padding: {x: 14, y: 7},
      align: 'center', wordWrap: {width: 1160} }).setOrigin(.5).setScrollFactor(0).setDepth(depth).setVisible(false);
    this.ui.showOnUiCamera(obj);
    return obj;
  }
  private prop(key: string, p: Point, height: number, origin = .92) {
    const image = this.add.image(p.x, p.y, variant(key)).setOrigin(.5, origin).setDepth(p.y);
    return image.setDisplaySize(height * image.width/image.height, height);
  }
  private say(message: string, ms = 2600): void {
    this.note.setText(message).setVisible(true);
    this.toastUntil = this.progress.activeMs + ms;
  }
  private updateLabel(label: Phaser.GameObjects.Text, value: string) {
    if (label.text !== value) label.setText(value);
    label.setVisible(!!value);
  }

  private decorate(): void {
    this.stoneArt = SWAMP_STONES.map(s => {
      const rock = this.prop('stone', s, s.radius * 1.65, .71);
      rock.setTint(s.unstable ? 0x7d9e7c : 0x98b99c);
      this.add.ellipse(s.x,s.y+8,s.radius*2.15,s.radius*.82,0x263e2b,.29)
        .setStrokeStyle(2,s.unstable?0x8cad75:0x5d947f,.62).setDepth(s.y-1);
      return rock;
    });
    this.caves.forEach((c, key) => {
      this.add.ellipse(c.x,c.y+3,151,31,0x101b12,.55).setDepth(c.y-3);
      this.prop('mouth-'+c.id,c,key==='melodia'?173:158,.965).setDepth(c.y-1);
      const done = this.progress.foods.has(key);
      this.add.ellipse(c.x,c.y+3,53,15,done?0x87ca92:0xd9a46c,done?.12:.08).setDepth(c.y);
      if (done) this.add.text(c.x+43,c.y-15,'✓',{fontFamily:FONT,fontSize:'22px',
        color:'#b6e3a7',stroke:'#182c23',strokeThickness:4}).setOrigin(.5).setDepth(c.y+1);
    });
    for (const q of FOREST_QUICKSAND) {
      this.drawAnchorTree(q.tree, q.id === 'deep' ? -1 : 1);
      this.add.ellipse(q.x,q.y,q.radius*1.72,q.radius*.99,0x634928,.16)
        .setStrokeStyle(2,0x86724a,.45).setDepth(q.y-2);
    }
    const w=FOREST_WHIP;
    this.whipArt=this.add.graphics().setPosition(w.x,w.y).setDepth(w.y+2).setVisible(!this.progress.whip);
    this.whipArt.fillStyle(0x241d17,.66).fillEllipse(0,5,45,17)
      .lineStyle(5,0x362517,1).strokeEllipse(0,-2,34,19)
      .lineStyle(3,0xba8250,1).strokeEllipse(0,-4,30,17)
      .lineStyle(3,0xe5b67c,.9).lineBetween(13,-6,25,-14)
      .lineStyle(4,0x70412b,1).lineBetween(21,-13,28,-19);
    for(const fruit of FOREST_FRUIT)this.drawPickup(fruit,'fruit');
    for(const torch of FOREST_TORCHES)this.drawPickup(torch,'torch');
    this.prop('totem', FOREST_SAVE_TOTEM, 98, .94).setTint(0xa6c3a0);
    this.totemLight = this.add.circle(FOREST_SAVE_TOTEM.x,FOREST_SAVE_TOTEM.y-51,18,0x85e9b5,.46)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(FOREST_SAVE_TOTEM.y+1)
      .setVisible(getActiveSaveTotem() === 'dark-forest');
    this.tweens.add({targets:this.totemLight,scale:1.26,alpha:.24,duration:910,yoyo:true,repeat:-1});
    const alreadyOpen=this.guardianTrailOpen();
    const guardPosition=alreadyOpen?GORILLA_ASIDE:FOREST_GUARDIAN;
    this.guardian=this.prop('gorilla',guardPosition,176,.997);
    this.guardianShadow=this.add.ellipse(guardPosition.x,guardPosition.y,130,33,0x0c1814,.57).setDepth(guardPosition.y-1);
    if(alreadyOpen)this.guardianPose(3,guardPosition.x,guardPosition.y);
    else this.tweens.add({targets:this.guardian,scaleY:this.guardian.scaleY*.976,duration:1200,ease:'Sine.easeInOut',yoyo:true,repeat:-1});
    OFFERINGS.forEach((f,i)=>{
      const x=FOREST_GUARDIAN.x-66+i*44,y=FOREST_GUARDIAN.y+28;
      this.add.ellipse(x,y,31,20,0x1e2d24,.94).setStrokeStyle(2,0x9d8b63,.87).setDepth(y-1);
      if(this.progress.foods.has(f.id))this.add.text(x,y-2,f.glyph,{fontFamily:FONT,fontSize:'21px',color:'#b8e4a6'})
        .setOrigin(.5).setDepth(y);
    });
    this.monkeys = FOREST_MONKEYS.map((source,i) => {
      // Raised feet are the branch; the stored source remains on the route for targeting.
      const image=this.prop('monkey',{x:source.x-18,y:source.y-45},70);
      const cue=this.hazardCue(source.x-18,source.y-115,'〰');
      return {source,image,cue,start:0,next:this.progress.activeMs+500+i*300};
    });
    this.boars=FOREST_BOARS.filter(b=>!this.progress.collected.has('boar:'+b.id)).map(source=>{
      const image=this.prop('boar',source,67),cue=this.hazardCue(source.x,source.y-77,'!');
      return {source,image,cue,health:FOREST_BOAR_HEALTH,facing:{x:1,y:0},phase:'walk',until:0,patrol:0,stunnedUntil:0};
    });
    this.birds=FOREST_BIRDS.map((source,i)=>{
      const image=this.prop('bird',source.from,58,.51).setVisible(false);
      return {source,image,period:5100+i*380,shift:i*1700+2100};
    });
  }

  private hazardCue(x:number,y:number,glyph:string) {
    return this.add.text(x,y,glyph,{fontFamily:FONT,fontSize:'31px',color:'#f9ba6a',stroke:'#302513',
      strokeThickness:4,fontStyle:'bold'}).setOrigin(.5).setDepth(y+175).setVisible(false);
  }

  private drawAnchorTree(p:Point,side:number) {
    this.add.ellipse(p.x,p.y+5,73,28,0x141e17,.54).setDepth(p.y-2);
    this.prop('tree',p,140,.94).setTint(0x9eae89).setFlipX(side<0).setDepth(p.y-1);
    // A brass loop tells the player which of the real branches can hold the whip.
    this.add.graphics().setPosition(p.x,p.y).setDepth(p.y+.2)
      .fillStyle(0x382e20,.88).fillCircle(0,-55,9)
      .lineStyle(2,0xe4c783,.93).strokeCircle(0,-55,7);
  }

  private drawPickup(p:Point & {id:string}, kind:'fruit'|'torch') {
    const key=kind+':'+p.id;
    if(this.progress.collected.has(key))return;
    const g=this.add.graphics();
    g.fillStyle(0x142019,.54).fillEllipse(0,6,36,14);
    const apple=kind==='fruit'
      ? this.add.image(0,-12,variant('apple')).setDisplaySize(39,39)
      : undefined;
    if(!apple){
      g.lineStyle(5,0x9d6640,1).lineBetween(-9,6,2,-14)
        .lineStyle(3,0xd3a16a,.94).lineBetween(-10,6,0,-13)
        .fillStyle(0xe99d44,1).fillEllipse(3,-18,13,19)
        .fillStyle(0xffdf8d,1).fillEllipse(3,-19,7,13);
    }
    const glow=this.add.circle(kind==='fruit'?0:4,kind==='fruit'?-7:-19,15,kind==='fruit'?0xfdd682:0xffae5f,.14)
      .setBlendMode(Phaser.BlendModes.ADD);
    const container=this.add.container(p.x,p.y,apple?[g,glow,apple]:[g,glow]).setDepth(p.y+2);
    this.tweens.add({targets:glow,alpha:.28,scale:1.44,duration:900,yoyo:true,repeat:-1});
    this.pickups.set(key,container);
  }

  private refreshObjective(): void {
    const remain=Math.max(0,Math.ceil((this.progress.torchUntil-this.progress.activeMs)/1000));
    const completed=getVillageProgress().darkForestFragmentObtained;
    this.ui.updateUtilityItems({machete:true, lamp:true, whip:this.progress.whip, 'forest-offerings':completed ? 0 : this.progress.foods.size});
    const status=completed?'Fragmento a salvo':`Ofrendas ${this.progress.foods.size}/4`;
    this.updateLabel(this.objectives,status+(remain?` · Antorcha ${remain} s`:''));
  }

  private updateContext(): { text: string; act: () => void } | undefined {
    const near=(p:Point,r:number)=>distance(this.pos,p)<=r;
    const action=(text:string,act:()=>void)=>({text:'ACCIÓN / ESPACIO · '+text,act});
    if(this.sand){
      return this.progress.whip?action('Lanzar el látigo hacia la rama',()=>this.whipRescue()):
        {text:this.sand.source.tutorial?'La arena tira de tus botas. Busca un látigo en el desvío anterior.':'¡Arenas movedizas! Sin el látigo no puedes escapar.',act:()=>{}};
    }
    if(this.jump)return undefined;
    if(near(FOREST_WHIP,60)&&!this.progress.whip)return action('Recoger el látigo',()=>{
      this.progress.whip=true;this.whipArt?.setVisible(false);
      this.say('Látigo encontrado. Úsalo con Acción si la arena te atrapa cerca de una rama.',4200);
    });
    if(near(FOREST_SAVE_TOTEM,68))return action(
      getActiveSaveTotem()==='dark-forest'?'Tótem de la Memoria · Activo':'Activar el Tótem de la Memoria',
      ()=>this.saveAtTotem());
    for(const fruit of FOREST_FRUIT)if(near(fruit,55)&&this.pickups.has('fruit:'+fruit.id))
      return action('Comer manzana · Recuperar energía',()=>{
        if(getVillageProgress().energy>=100){this.say('Ya tienes toda la energía. Deja esta manzana para más tarde.');return;}
        this.consumePickup('fruit:'+fruit.id);
        setVillageEnergy(100);this.syncEnergy();this.cameras.main.flash(260,105,159,93,false);
        this.say('Manzana del refugio · Energía recuperada al 100 %.');
      });
    for(const torch of FOREST_TORCHES)if(near(torch,55)&&this.pickups.has('torch:'+torch.id))
      return action(`Encender antorcha · ${FOREST_TORCH_DURATION_MS/1000} s de luz`,()=>{
        if(this.progress.torchUntil>this.progress.activeMs){this.say('La antorcha anterior aún arde. Guarda esta para después.');return;}
        this.consumePickup('torch:'+torch.id);
        this.progress.torchUntil=this.progress.activeMs+FOREST_TORCH_DURATION_MS;
        this.say(`Durante ${FOREST_TORCH_DURATION_MS/1000} segundos puedes ver todo lo que hay en pantalla.`);
      });
    const completed=getVillageProgress().darkForestFragmentObtained;
    if(!this.guardianMoving && near(this.guardianTrailOpen()?GORILLA_ASIDE:FOREST_GUARDIAN,118))
      return action('Hablar con el gran guardián',()=>this.talkGuard());
    if(near(FOREST_EXIT,87))return action(completed?'Seguir hacia el Río de los Cocodrilos':'El paso está custodiado',()=>{
      if(completed)this.fadeTo('WorldMapScene',{characterId:this.characterId,startAtMap:true,destination:'crocodileRiver'});
      else this.talkGuard();
    });
    if(this.nearSwamp())return {text:'SALTO / MAYÚS · Apunta a una roca o a la otra orilla',act:()=>{}};
    return undefined;
  }
  private consumePickup(id: string) {
    this.progress.collected.add(id);this.pickups.get(id)?.destroy(true);this.pickups.delete(id);
  }
  private saveAtTotem() {
    if(getActiveSaveTotem()==='dark-forest'){this.say('Este tótem ya guarda tu punto de retorno.');return;}
    activateSaveTotem('dark-forest');this.totemLight.setVisible(true);
    this.cameras.main.flash(300,85,157,120,false);
    this.say('Tótem de la Memoria activado · Volverás aquí si caes.',4150);
  }
  private guardianTrailOpen():boolean {
    return getVillageProgress().darkForestFragmentObtained || this.progress.collected.has(GORILLA_OPEN);
  }
  private guardianPose(frame:number,x:number,y:number):void {
    const actor=this.guardian;
    if(!actor)return;
    const key=variant('gorilla-step-'+frame);
    if(this.textures.exists(key))actor.setTexture(key);
    actor.setOrigin(.5,.997).setPosition(x,y).setDepth(y+.5);
    const height=frame===3?191:frame===2?187:182;
    actor.setDisplaySize(height*(actor.width/actor.height),height);
    this.guardianShadow?.setPosition(x,y).setDepth(y-1);
  }
  private releaseGuardianTrail():void {
    if(this.guardianMoving||this.guardianTrailOpen())return;
    if(!this.guardian)return;
    this.guardianMoving=true;
    this.tweens.killTweensOf(this.guardian);
    const step={phase:0};
    this.tweens.add({targets:step,phase:1,duration:1160,ease:'Linear',
      onUpdate:()=>{
        const t=step.phase;
        const walk=Math.max(0,Math.min(1,(t-.15)/.78));
        const frame=t<.30?1:t<.78?2:3;
        const x=Phaser.Math.Linear(FOREST_GUARDIAN.x,GORILLA_ASIDE.x,walk);
        const y=Phaser.Math.Linear(FOREST_GUARDIAN.y,GORILLA_ASIDE.y,walk);
        this.guardianPose(frame,x,y-Math.sin(walk*Math.PI*2)**2*4);
        this.guardianShadow?.setPosition(x,y).setDepth(y-1);
      },
      onComplete:()=>{
        this.guardianPose(3,GORILLA_ASIDE.x,GORILLA_ASIDE.y);
        this.progress.collected.add(GORILLA_OPEN);
        this.guardianMoving=false;
        this.say('El guardián abrió el paso. Sigue el sendero de las losas.',4100);
      }});
  }
  private talkGuard() {
    if(getVillageProgress().darkForestFragmentObtained){
      this.say('La salida está más adelante. Que el río te lleve lejos.',3600);
      return;
    }
    if(guardianCanOpenCave(this.progress)){
      if(this.guardianTrailOpen())this.say('Sigue el sendero de las losas; ya está libre.');
      else this.releaseGuardianTrail();
      return;
    }
    const rows=OFFERINGS.map(f=>(this.progress.foods.has(f.id)?'✓':'○')+'  '+f.name);
    this.showPanel('LAS CUATRO OFRENDAS','Trae una ofrenda de cada cueva y te abriré el sendero.\n\n'+rows.join('\n'));
  }
  private touchTrail():boolean {
    if(this.sand||this.jump)return false;
    for(const [key,cave] of this.caves)if(forestCaveSillTouched(this.pos,cave)){
      this.fadeTo('DarkForestTrialScene',{characterId:this.characterId,trial:key});
      return true;
    }
    if(forestMemoryTrailTouched(this.pos,this.guardianTrailOpen(),getVillageProgress().darkForestFragmentObtained)){
      this.fadeTo('DarkForestFinalScene',{characterId:this.characterId});
      return true;
    }
    return false;
  }
  private showPanel(title:string,message:string) {
    if(this.panel)return;
    const screen=this.add.rectangle(960,540,1920,1080,0x081210,.66).setInteractive();
    const card=this.add.rectangle(960,540,990,550,0x172b22,.99).setStrokeStyle(4,0xbfa56a);
    const head=this.add.text(960,332,title,{fontFamily:FONT,fontSize:'50px',color:'#f4d18c'})
      .setOrigin(.5);
    const body=this.add.text(960,530,message,{fontFamily:FONT,fontSize:'34px',color:'#fbecd2',
      align:'center',lineSpacing:10,wordWrap:{width:830}}).setOrigin(.5);
    const close=this.add.text(960,755,'Volver al sendero  ✦',{fontFamily:FONT,fontSize:'31px',color:'#fff1c8',
      backgroundColor:'#344733',padding:{x:28,y:14}}).setOrigin(.5).setInteractive({useHandCursor:true});
    this.panel=this.add.container(0,0,[screen,card,head,body,close]).setScrollFactor(0).setDepth(1500);
    this.ui.showOnUiCamera(this.panel);
    close.on('pointerdown',()=>this.closePanel());
  }
  private closePanel() { this.panel?.destroy(true);this.panel=undefined; }
  private fadeTo(scene: string,data: Record<string,unknown>): void {
    if(this.leave)return;
    this.leave=true;
    this.cameras.main.once('camerafadeoutcomplete',()=>this.scene.start(scene,data));
    this.cameras.main.fadeOut(270,12,24,20);
  }

  update(_time:number,delta:number): void {
    if(this.leave)return;
    const keys=this.cursors,k=this.extra,d=this.ui.touchDirections;
    const actionInput=!!(keys?.space.isDown||k?.ENTER.isDown);
    const jumpInput=!!keys?.shift.isDown;
    const touchAction=this.ui.consumeShootRequest();
    const action=(!this.actionDown&&actionInput)||touchAction;
    const jump=(!this.jumpDown&&jumpInput)||this.touchJump;
    this.actionDown=actionInput;this.jumpDown=jumpInput;this.touchJump=false;
    if(this.panel){
      if(action||k?.ESC.isDown)this.closePanel();
      return;
    }
    const dt=Math.min(delta,47);
    this.progress.activeMs+=dt;
    const t=this.progress.activeMs;
    const move=unit(Number(!!(d.right||keys?.right.isDown||k?.D.isDown))-Number(!!(d.left||keys?.left.isDown||k?.A.isDown)),
      Number(!!(d.down||keys?.down.isDown||k?.S.isDown))-Number(!!(d.up||keys?.up.isDown||k?.W.isDown)));
    const moving=!!(move.x||move.y);
    if(moving&&!this.sand){
      this.aim=move;
      this.facing=Math.abs(move.x)>Math.abs(move.y)*.87?'side':move.y>0?'down':'up';
    }
    const target=this.updateContext();
    if(action&&target?.text.startsWith('ACCIÓN'))target.act();
    else if(action&&!this.sand&&!this.jump)this.swing();
    if(this.leave||this.panel)return;
    if(jump&&!this.sand&&!this.jump)this.startJump();
    if(this.jump)this.stepJump();
    else if(moving&&!this.sand){
      this.walk(move,dt);
      this.walkClock+=dt;
    }
    if(this.touchTrail())return;
    this.updateSand();
    if(this.leave)return;
    this.updateStones();
    if(this.leave)return;
    this.updateMonkeys();
    this.updateBoars(dt);
    this.updateBirds();
    if(this.leave)return;
    this.updateBlade();
    this.paintHero(moving);
    this.paintFog();
    this.refreshObjective();
    this.updateLabel(this.hint,this.updateContext()?.text??'');
    if(t>=this.toastUntil)this.note.setVisible(false);
  }

  private stoneIndex(p: Point) {
    return SWAMP_STONES.findIndex(s=>distance(p,s)<=s.radius);
  }
  private nearSwamp() {
    return this.stoneIndex(this.pos)>=0||FOREST_SWAMP_BANKS.some(b=>distance(b,this.pos)<138);
  }
  private solidAt(p:Point, allowStoneChange:boolean) {
    if(!forestWalkable(p.x,p.y))return false;
    if(forestGuardianTrailBlocked(p,this.guardianTrailOpen()))return false;
    if(!this.guardianMoving && this.guardian && distance(p,this.guardian)<39)return false;
    if(!getVillageProgress().darkForestFragmentObtained&&distance(p,FOREST_EXIT)<104)return false;
    const to=this.stoneIndex(p),from=this.stoneIndex(this.pos);
    return allowStoneChange||to===from||(to<0&&from<0);
  }
  private walk(move:Point,dt:number) {
    const step=WALK*dt/1000;
    const from=patient(this.pos);
    const x={x:this.pos.x+step*move.x,y:this.pos.y};
    if(this.solidAt(x,false))this.pos.x=x.x;
    const y={x:this.pos.x,y:this.pos.y+step*move.y};
    if(this.solidAt(y,false))this.pos.y=y.y;
    if(forestGroundAt(this.pos.x,this.pos.y)==='land'&&this.stoneIndex(this.pos)<0){
      const inSand=FOREST_QUICKSAND.some(z=>distance(z,this.pos)<z.radius+14);
      if(!inSand){
        this.safe=patient(this.pos);
        if(FOREST_SWAMP_BANKS.some(b=>distance(b,this.pos)<125))this.bank=patient(this.pos);
      } else if(FOREST_QUICKSAND.every(z=>distance(z,from)>z.radius+8)) {
        this.safe=from;
      }
    }
  }
  private startJump() {
    const t=this.progress.activeMs;
    const from=patient(this.pos), fromSwamp=this.nearSwamp();
    let target=from;
    if(fromSwamp) {
      const stoneId=this.stoneIndex(from);
      const candidates:Point[]=[...SWAMP_STONES.filter((_,i)=>i!==stoneId&&!this.sunk(i)),
        ...(stoneId>=0?FOREST_SWAMP_BANKS:[])];
      const next=pickForestJump(this.pos,this.aim,candidates);
      if(next) target=patient(next);
      else {
        const offset={x:from.x+this.aim.x*121,y:from.y+this.aim.y*121};
        if(forestGroundAt(offset.x,offset.y)==='swamp')target=offset;
      }
    }
    this.jump={from,target,start:t,duration:fromSwamp?555:397,fromSwamp};
  }
  private stepJump(){
    const jump=this.jump!;
    const ratio=Math.min(1,(this.progress.activeMs-jump.start)/jump.duration);
    const u=Phaser.Math.Easing.Quadratic.InOut(ratio);
    this.pos.x=Phaser.Math.Linear(jump.from.x,jump.target.x,u);
    this.pos.y=Phaser.Math.Linear(jump.from.y,jump.target.y,u);
    this.airborne=Math.sin(ratio*Math.PI)*42;
    if(ratio<1)return;
    this.jump=undefined;this.airborne=0;
    const index=this.stoneIndex(this.pos);
    if(jump.fromSwamp&&(!this.solidAt(this.pos,true)||(index>=0&&this.sunk(index))))this.fallSwamp();
    else if(index<0&&forestGroundAt(this.pos.x,this.pos.y)==='land'){
      this.safe=patient(this.pos);
      if(jump.fromSwamp)this.bank=patient(this.pos);
    }
  }
  private sunk(i:number){
    const t=this.progress.activeMs;
    const since=this.stonesStarted.get(i);
    return since!==undefined&&t-since>=960&&t-since<4600;
  }
  private updateStones(): void {
    const t=this.progress.activeMs;
    const i=this.jump?-1:this.stoneIndex(this.pos);
    if(i>=0&&SWAMP_STONES[i].unstable&&!this.stonesStarted.has(i))this.stonesStarted.set(i,t);
    for(const [j,when] of this.stonesStarted){
      const sprite=this.stoneArt[j],s=SWAMP_STONES[j];
      if(this.sunk(j)){
        sprite.setAlpha(.27).setPosition(s.x,s.y+15);
        if(j===i)this.fallSwamp();
      } else if(t-when>=4600) {
        this.stonesStarted.delete(j);sprite.setAlpha(1).setPosition(s.x,s.y);
      } else {
        sprite.setAlpha(.90+.10*Math.sin(t*.033)).setPosition(s.x+Math.sin(t*.035)*2,s.y+Math.sin(t*.04)*2);
      }
    }
  }
  private fallSwamp() {
    this.sand=undefined;
    this.jump=undefined;this.airborne=0;
    this.pos=patient(this.bank);
    this.safe=patient(this.bank);
    this.cameras.main.centerOn(this.pos.x,this.pos.y);
    this.hurt(22,'Te hundiste en el pantano. Regresas a la última orilla.');
  }

  private updateSand(){
    const t=this.progress.activeMs;
    if(this.rescued){
      if(t>this.rescued.until){this.rescued=undefined;this.ropeEffect.clear();}
      else this.paintRope();
    }
    if(this.jump||t<this.sandImmuneUntil)return;
    if(!this.sand){
      const source=FOREST_QUICKSAND.find(q=>distance(q,this.pos)<q.radius*.81);
      if(!source)return;
      this.sand={source,since:t,from:patient(this.safe)};
      this.say(source.tutorial?'Arena movediza · La rama es un buen punto de agarre.':'¡La arena te está tragando!',2800);
      return;
    }
    if(t-this.sand.since<(this.sand.source.tutorial?3300:2800))return;
    const {source,from}=this.sand;
    this.sand=undefined;
    this.sandImmuneUntil=t+1100;
    if(!source.tutorial){this.hurt(100,'La arena te engulló.',true);return;}
    this.pos=from;this.safe=patient(from);
    this.hurt(9,'Lograste volver a suelo firme. Hay un látigo en el desvío.');
  }
  private whipRescue() {
    if(!this.sand||!this.progress.whip)return;
    const {source,from}=this.sand,t=this.progress.activeMs;
    const start=patient(this.pos);
    const along=unit(source.tree.x-source.x,source.tree.y-source.y);
    const extra={x:source.tree.x+along.x*27,y:source.tree.y+along.y*27};
    const target=forestWalkable(extra.x,extra.y)?extra:forestWalkable(source.tree.x,source.tree.y)?source.tree:from;
    this.rescued={source,until:t+540};
    this.sand=undefined;this.sandImmuneUntil=t+2500;
    this.jump={from:start,target,start:t,duration:410,fromSwamp:false};
    this.paintRope();
    this.say('La rama aguanta. ¡Fuera de la arena!');
  }

  private paintRope() {
    const tree=this.rescued?.source.tree;
    if(!tree)return;
    const handY=this.pos.y-this.airborne-25;
    this.ropeEffect.clear().lineStyle(5,0x463624,.86).lineBetween(this.pos.x,handY+2,tree.x,tree.y-55)
      .lineStyle(2,0xe3aa68,.98).lineBetween(this.pos.x,handY,tree.x,tree.y-55);
    this.ropeEffect.setDepth(Math.max(this.pos.y,tree.y)+15);
  }

  private updateMonkeys() {
    const t=this.progress.activeMs;
    for(const m of this.monkeys){
      m.image.x=m.source.x-18+(m.target?Math.sin(t*.048)*5:Math.sin(t*.004)*2);
      m.image.setTint(m.target?0xf9d3a6:0xffffff);
      m.cue.setVisible(!!m.target);
      const near=distance(m.source,this.pos)<234;
      if(!m.target&&near&&t>=m.next){
        m.target=patient(this.pos);m.start=t;continue;
      }
      if(!m.target||t-m.start<FOREST_MONKEY_WARNING_MS)continue;
      // The target is locked before launch; the player can always step aside.
      const source={x:m.image.x,y:m.image.y-47},target=m.target;
      const image=this.add.image(source.x,source.y,variant('banana')).setDisplaySize(36,34).setDepth(4950);
      this.ui.ignoreWorldObject(image);
      this.bananas.push({source,target,start:t,image});
      m.target=undefined;m.next=t+FOREST_MONKEY_RECOVERY_MS;
    }
    for(let i=this.bananas.length-1;i>=0;i--){
      const banana=this.bananas[i],u=Math.min(1,(t-banana.start)/FOREST_MONKEY_FLIGHT_MS);
      banana.image.setPosition(Phaser.Math.Linear(banana.source.x,banana.target.x,u),
        Phaser.Math.Linear(banana.source.y,banana.target.y,u)-Math.sin(Math.PI*u)*33).setRotation(u*6);
      if(u<1)continue;
      banana.image.destroy();this.bananas.splice(i,1);
      const landing=this.add.ellipse(banana.target.x,banana.target.y,31,14,0xc0ad69,.5)
        .setDepth(banana.target.y+3).setStrokeStyle(1,0xe8c470,.62);
      this.ui.ignoreWorldObject(landing);
      this.tweens.add({targets:landing,scale:1.55,alpha:0,duration:280,onComplete:()=>landing.destroy()});
      if(!this.jump&&distance(banana.target,this.pos)<38)this.hurt(14,'¡Plátano! Apártate cuando el mono agite las ramas.');
    }
  }

  private updateBoars(dt:number){
    const t=this.progress.activeMs;
    for(const b of this.boars){
      if(b.health<=0)continue;
      const s=b.image, d=distance(s,this.pos);
      b.cue.setPosition(s.x,s.y-80).setDepth(s.y+145).setVisible(b.phase==='warn');
      if(t<b.stunnedUntil)continue;
      if(b.phase==='warn'){
        if(t>=b.until){b.phase='charge';b.until=t+480;b.cue.setVisible(false);}
        continue;
      }
      if(b.phase==='charge'){
        if(t>=b.until||!this.moveBoar(b,b.facing,462*dt/1000)){
          b.phase='rest';b.until=t+1250;continue;
        }
        if(!this.jump&&d<54){this.hurt(24,'¡Embestida! Esquiva al jabalí antes de usar el machete.');b.phase='rest';b.until=t+950;}
        continue;
      }
      if(b.phase==='rest'&&t<b.until)continue;
      b.phase='walk';
      if(d<179&&d>0&&distance(b.source,s)<275){
        b.facing=unit(this.pos.x-s.x,this.pos.y-s.y);s.setFlipX(b.facing.x<0);
        b.phase='warn';b.until=t+590;
        continue;
      }
      const to=b.source.patrol[b.patrol%b.source.patrol.length];
      if(distance(s,to)<9){b.patrol++;continue;}
      if(!this.moveBoar(b,unit(to.x-s.x,to.y-s.y),67*dt/1000))b.patrol++;
    }
  }
  private moveBoar(b:Boar,heading:Point,step:number){
    const s=b.image, x=s.x+heading.x*step,y=s.y+heading.y*step;
    if(forestGroundAt(x,y)!=='land'||distance(b.source,{x,y})>310)return false;
    s.setPosition(x,y).setDepth(y).setFlipX(heading.x<0);
    return true;
  }
  private updateBirds(){
    const t=this.progress.activeMs;
    for(const b of this.birds){
      const inCycle=(t+b.shift)%b.period;
      if(inCycle>1150){b.image.setVisible(false);continue;}
      const u=inCycle/1150;
      const reverse=Math.floor((t+b.shift)/b.period)%2===1;
      const from=reverse?b.source.to:b.source.from,to=reverse?b.source.from:b.source.to;
      const x=Phaser.Math.Linear(from.x,to.x,u), y=Phaser.Math.Linear(from.y,to.y,u);
      b.image.setPosition(x,y-30-Math.sin(u*19)*6).setDepth(y+20).setFlipX(to.x<from.x)
        .setVisible(true).setAngle(Math.sin(u*31)*11).setScale(b.image.scaleX,Math.abs(b.image.scaleX)*(.75+.25*Math.abs(Math.sin(u*22))));
      if(u>.16&&u<.91&&!this.jump&&distance(this.pos,{x,y})<43)
        this.hurt(14,'¡Un ave cruza el sendero! Espera en un ensanche.');
    }
  }

  private swing(){
    const t=this.progress.activeMs;
    if(t-this.swingStart<490)return;
    this.swingStart=t;this.swingAim=patient(this.aim);
    this.swingFacing=this.facing;this.swingHit=false;
  }
  private updateBlade(){
    this.bladeEffect.clear();
    const t=this.progress.activeMs,phase=t-this.swingStart;
    if(phase<0||phase>340)return;
    if(phase>=92&&!this.swingHit){
      this.swingHit=true;
      const b=this.boars.filter(b=>b.health>0&&forestBladeReaches(this.pos,b.image,this.swingAim))
        .sort((a,b)=>distance(a.image,this.pos)-distance(b.image,this.pos))[0];
      if(b){
        b.health--;
        b.phase='rest';b.until=t+950;b.stunnedUntil=t+410;
        b.image.setTint(0xf4b27a);b.cue.setVisible(false);
        if(b.health<=0){
          this.progress.collected.add('boar:'+b.source.id);
          this.tweens.add({targets:b.image,alpha:0,angle:b.image.flipX?-20:20,duration:490,
            onComplete:()=>{b.image.setVisible(false);}});
          this.say('El jabalí ya no bloquea el sendero.');
        }else{
          const n=unit(b.image.x-this.pos.x,b.image.y-this.pos.y);
          this.moveBoar(b,n,16);
          this.time.delayedCall(190,()=>{if(b.image.active)b.image.clearTint();});
        }
      }
    }
    const a=Math.atan2(this.swingAim.y,this.swingAim.x), source={x:this.pos.x,y:this.pos.y-25};
    const blend=Math.sin(phase*Math.PI/340);
    this.bladeEffect.setDepth(this.pos.y+6).lineStyle(3,0xfcdb9a,blend*.61).beginPath()
      .arc(source.x,source.y,47,a-.86,a+.64).strokePath();
  }
  private paintHero(moving:boolean) {
    const phase=this.progress.activeMs-this.swingStart;
    const swinging=phase>=0&&phase<=340;
    const facing=swinging?this.swingFacing:this.facing;
    const mirror=facing==='side'&&(swinging?this.swingAim.x:this.aim.x)<0;
    const walkFrame=Math.floor(this.walkClock/117)%4;
    const blade='blade-'+(facing==='side'?'right':facing)+'-'+Math.min(3,1+Math.floor(phase/105));
    const key=this.skin(swinging?blade:this.jump?'jump-'+facing:moving?facing+(['','1','','2'][walkFrame]):facing);
    const y=this.pos.y-this.airborne+(this.sand?Math.min(17,(this.progress.activeMs-this.sand.since)*.011):0);
    const size=76*getCharacterDisplayScale(this.characterId);
    const layout = swinging ? getMachetePoseLayout(this.characterId, facing, size) : { size, originY: .94 };
    this.avatar.setTexture(key).setDisplaySize(layout.size,layout.size).setOrigin(.5,layout.originY)
      .setPosition(this.pos.x,y).setDepth(this.pos.y+3).setFlipX(mirror)
      .setAlpha(this.progress.activeMs<this.hitGuard&&Math.floor(this.progress.activeMs/112)%2===0?.55:
        this.sand&&!this.sand.source.tutorial?.93:1);
    this.shadow.setPosition(this.pos.x,this.pos.y)
      .setScale(1-this.airborne*.004).setDepth(this.pos.y+1);
    const side=mirror?-1:1;
    const arm=facing==='side'?side*16:facing==='up'?-12:13;
    const lampX=this.pos.x+arm,lampY=y-(facing==='up'?31:29)+(moving?Math.sin(this.walkClock*.030)*2:0);
    this.lamp.setPosition(lampX,lampY).setDepth(this.pos.y+(facing==='up'?2.5:5))
      .setAngle(moving?3*Math.sin(this.walkClock*.029):0);
    this.lampHalo.setPosition(lampX,lampY-8).setDepth(this.pos.y+5.25);
  }

  private paintFog(force = false) {
    const lit=this.progress.torchUntil>this.progress.activeMs;
    this.fog.setVisible(!lit);
    if(lit){this.fogAt.x=-999;return;}
    const c=this.cameras.main;
    const x=(DESIGN_W*.5+(this.pos.x-c.scrollX-DESIGN_W*.5)*c.zoom)*FOG_W/DESIGN_W;
    const y=(DESIGN_H*.5+(this.pos.y-28-c.scrollY-DESIGN_H*.5)*c.zoom)*FOG_H/DESIGN_H;
    const isNew=Math.hypot(this.fogAt.x-x,this.fogAt.y-y)>1||
      this.fogAt.dx!==this.aim.x||this.fogAt.dy!==this.aim.y;
    if(!force&&!isNew)return;
    this.fogAt={x,y,dx:this.aim.x,dy:this.aim.y};
    const ctx=this.fogCanvas.getContext();
    ctx.globalCompositeOperation='source-over';ctx.clearRect(0,0,FOG_W,FOG_H);
    ctx.fillStyle='rgba(4,12,17,.965)';ctx.fillRect(0,0,FOG_W,FOG_H);
    ctx.globalCompositeOperation='destination-out';
    // Wide, readable near light plus a narrower lobe in the walking direction.
    const hole=(xx:number,yy:number,core:number,outer:number,opacity:number)=>{
      const light=ctx.createRadialGradient(xx,yy,core,xx,yy,outer);
      light.addColorStop(0,'rgba(255,255,255,'+opacity+')');
      light.addColorStop(.55,'rgba(255,255,255,'+opacity*.64+')');
      light.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=light;ctx.fillRect(xx-outer,yy-outer,outer*2,outer*2);
    };
    hole(x+this.aim.x*46,y+this.aim.y*46,21,76,.72);
    hole(x,y,29,100,.99);
    ctx.globalCompositeOperation='source-over';
    this.fogCanvas.refresh();
  }
  private syncEnergy() {
    const value=getVillageProgress().energy;
    this.registry.set('arkanis.player.energy',value);this.ui.updateEnergy(value);
  }
  private hurt(amount:number,message:string,force=false) {
    if(this.leave||(!force&&this.progress.activeMs<this.hitGuard))return;
    this.hitGuard=this.progress.activeMs+1000;
    setVillageEnergy(getVillageProgress().energy-amount);this.syncEnergy();
    this.say(message);
    this.cameras.main.shake(128,.003);
    if(getVillageProgress().energy<=0){
      this.leave=true;
      this.scene.launch('GameOverScene',{characterId:this.characterId,sourceSceneKey:this.scene.key});
      this.scene.pause();
      return;
    }
    this.avatar.setTint(0xffac92);
    this.tweens.add({targets:this.avatar,alpha:.45,duration:106,yoyo:true,repeat:1,
      onComplete:()=>{if(this.avatar.active)this.avatar.clearTint().setAlpha(1);}});
  }
}
