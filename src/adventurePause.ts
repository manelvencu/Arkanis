import type * as Phaser from 'phaser';
import { renderAdventureMap, worldMapName } from './adventureMaps';
import { openPlayerHelp } from './playerHelp';

type Point = {x:number;y:number};
type MapTarget = { toggle:()=>void; isOpen:()=>boolean; allowed?:()=>boolean };
const customMaps = new WeakMap<Phaser.Scene,MapTarget>();
const positions = new WeakMap<Phaser.Scene,()=>Point>();
const playable = new WeakSet<Phaser.Scene>();
const controllers = new WeakMap<Phaser.Game,ReturnType<typeof makeController>>();

export function registerAdventureMap(scene:Phaser.Scene,map:MapTarget):void {
  customMaps.set(scene,map);
  scene.events.once('shutdown',()=>customMaps.delete(scene));
}
export function registerAdventureMapPosition(scene:Phaser.Scene,position:()=>Point):void {
  positions.set(scene,position);
  scene.events.once('shutdown',()=>positions.delete(scene));
}
export function createAdventureMenuButton(scene:Phaser.Scene,x:number,y:number,scale=1) {
  playable.add(scene);
  scene.events.once('shutdown',()=>playable.delete(scene));
  const ink=scene.add.graphics();
  const draw=(hover:boolean)=>{
    ink.clear().fillStyle(hover?0x5b390f:0x231610,.97).fillRoundedRect(-30,-25,60,50,12)
      .lineStyle(2,0xf6c75f,1).strokeRoundedRect(-30,-25,60,50,12)
      .lineStyle(3,hover?0xffffca:0xffe6a3,1);
    for(const dy of [-10,0,10])ink.lineBetween(-14,dy,14,dy);
  };
  draw(false);
  const group=scene.add.container(x,y,[ink]).setScrollFactor(0).setDepth(1265).setScale(scale)
    .setSize(72,63).setName('Menú de pausa').setInteractive({useHandCursor:true});
  group.on('pointerover',()=>draw(true)).on('pointerout',()=>draw(false));
  group.on('pointerup',()=>controllers.get(scene.game)?.toggle(scene));
  return group;
}

function makeController(game:Phaser.Game) {
  let dialog:HTMLDialogElement|undefined;
  let mode:'menu'|'map'='menu';
  let owner:Phaser.Scene|undefined;
  let originalFocus:HTMLElement|undefined;
  const active=()=>game.scene.getScenes(true,true)[0];
  const help=()=>document.querySelector('#arkanis-player-help[open]') as HTMLDialogElement|null;
  const button=(label:string,run:()=>void)=>{
    const node=document.createElement('button');node.type='button';node.textContent=label;node.onclick=run;
    return node;
  };
  const clearInput=(scene:Phaser.Scene)=>{
    scene.input.keyboard?.resetKeys();
    scene.input.resetPointers();
    scene.events.emit('adventure-pause-input-clear');
  };
  const close=()=>{
    if(!dialog)return;
    const source=owner;
    dialog.close();dialog.remove();dialog=undefined;owner=undefined;
    if(source?.sys.isActive())clearInput(source);
    game.resume();originalFocus?.focus();originalFocus=undefined;
  };
  function render(next:'menu'|'map'):void {
    if(!dialog||!owner)return;
    mode=next;
    const scene=owner;
    dialog.classList.toggle('showing-map',mode==='map');
    const heading=document.createElement('h1');heading.id='arkanis-pause-heading';
    const caption=document.createElement('p');caption.className='pause-kicker';
    caption.textContent=next==='map'?'MAPA DEL MUNDO':'LAS TIERRAS DE ARKANIS';
    heading.textContent=next==='map'?worldMapName(scene.scene.key)??'Mapa':'En pausa';
    dialog.replaceChildren(caption,heading);
    const actions=document.createElement('div');actions.className='pause-actions';
    if(next==='menu'){
      actions.append(button('Cómo se juega',()=>openPlayerHelp(game,{closeLabel:'Volver al menú'})));
      if(worldMapName(scene.scene.key))actions.append(button('Mapa del mundo',()=>requestMap(scene,true)));
      actions.append(button('Continuar partida',close));
    }else{
      dialog.append(renderAdventureMap(scene.scene.key,positions.get(scene)?.()));
      const legend=document.createElement('p');legend.className='map-legend';
      legend.textContent=positions.has(scene)||/Mountain|River|Falls|Spirit|Sanctuary/.test(scene.scene.key)?'●  Tu posición aproximada':'Vista general del mundo';
      dialog.append(legend);
      actions.append(button('Continuar partida',close));
    }
    dialog.append(actions);
    actions.querySelector<HTMLButtonElement>('button:last-child')?.focus();
  }
  function show(scene:Phaser.Scene,next:'menu'|'map'):void {
    if(dialog){if(owner===scene)render(next);return;}
    if(help()||game.isPaused||!scene.sys.isActive())return;
    owner=scene;
    originalFocus=document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    dialog=document.createElement('dialog');dialog.id='arkanis-adventure-pause';
    dialog.setAttribute('aria-labelledby','arkanis-pause-heading');
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
    clearInput(scene);
    game.pause();
    document.body.append(dialog);
    dialog.showModal();
    render(next);
  }
  function requestMap(scene:Phaser.Scene,fromMenu=false):void {
    if(!worldMapName(scene.scene.key))return;
    if(dialog&&mode==='map'){close();return;}
    const custom=customMaps.get(scene);
    if(custom){
      if(custom.allowed&&!custom.allowed())return;
      if(game.isPaused&&!dialog)return;
      if(dialog)close();
      clearInput(scene);
      if(!fromMenu||!custom.isOpen())custom.toggle();
      return;
    }
    show(scene,'map');
  }
  function toggle(scene=active()):boolean {
    if(help()){help()?.close();return true;}
    if(dialog){close();return true;}
    if(scene&&playable.has(scene)&&!game.isPaused){show(scene,'menu');return true;}
    return false;
  }
  function moveFocus(direction:number):void{
    const options=Array.from(dialog?.querySelectorAll('button')??[]);
    const current=options.indexOf(document.activeElement as HTMLButtonElement);
    options[(current+direction+options.length)%options.length]?.focus();
  }
  const key=(e:KeyboardEvent)=>{
    if(!e.isTrusted||e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLElement&&/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName))return;
    const guide=help();
    if(guide){
      e.stopImmediatePropagation();
      if(e.code==='Escape'){e.preventDefault();guide.close();}
      return;
    }
    const scene=active();
    const isMap=e.code==='KeyM'&&!!scene&&!!worldMapName(scene.scene.key);
    const isMenu=e.code==='KeyP'&&(!!dialog||!!scene&&playable.has(scene))&&(!game.isPaused||!!dialog);
    const isClose=e.code==='Escape'&&(!!dialog||!!scene&&customMaps.get(scene)?.isOpen());
    if(!dialog&&!isMap&&!isMenu&&!isClose)return;
    if(game.isPaused&&!dialog)return;
    // Keep keyboard focus and the game state separate while the native modal is open.
    if(dialog&&(e.code==='Tab'||e.code==='Enter'||e.code==='Space')){
      e.stopImmediatePropagation();
      if(e.repeat&&e.code!=='Tab')e.preventDefault();
      return;
    }
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat)return;
    if(isMenu){toggle(scene);return;}
    if(isMap){requestMap(scene!);return;}
    if(isClose){if(dialog)close();else requestMap(scene!);return;}
    if(dialog&&e.code==='ArrowUp')moveFocus(-1);
    if(dialog&&e.code==='ArrowDown')moveFocus(1);
  };
  window.addEventListener('keydown',key,true);
  game.events.once('destroy',()=>{
    window.removeEventListener('keydown',key,true);
    dialog?.remove();
  });
  const pad=(pressed:ReadonlySet<string>,previous:ReadonlySet<string>):boolean=>{
    const fresh=(key:string)=>pressed.has(key)&&!previous.has(key);
    const scene=active(), guide=help();
    if(guide){
      if(fresh('jewel')||fresh('back')||fresh('action'))guide.close();
      return true;
    }
    if(fresh('jewel')&&toggle(scene))return true;
    if(dialog){
      if(fresh('back'))close();
      else if(fresh('map')&&scene&&worldMapName(scene.scene.key))requestMap(scene);
      else if(fresh('up')||fresh('left'))moveFocus(-1);
      else if(fresh('down')||fresh('right'))moveFocus(1);
      else if(fresh('action')&&dialog.contains(document.activeElement))(document.activeElement as HTMLElement).click();
      return true;
    }
    if(fresh('map')&&scene&&worldMapName(scene.scene.key)&&!game.isPaused){requestMap(scene);return true;}
    if(fresh('back')&&scene&&customMaps.get(scene)?.isOpen()){requestMap(scene);return true;}
    return false;
  };
  return {toggle,pad};
}

export function installAdventurePause(game:Phaser.Game):void { controllers.set(game,makeController(game)); }
export function handleAdventurePad(game:Phaser.Game,pressed:ReadonlySet<string>,previous:ReadonlySet<string>):boolean {
  return controllers.get(game)?.pad(pressed,previous)??false;
}
