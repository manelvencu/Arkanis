import type * as Phaser from 'phaser';
import { handleAdventurePad } from './adventurePause';
import { PAD_COMMANDS, copyPad, detectBinding, padIsNeutral, readPad, sameBinding, standardSnesProfile, validProfile,
  type PadCommand,type PadProfile,type PadSnapshot } from './gamepadBindings';

const labels:Record<PadCommand,string> = {
  up:'Cruceta · arriba',down:'Cruceta · abajo',left:'Cruceta · izquierda',right:'Cruceta · derecha',
  action:'A · acción / disparo',jump:'B · salto',sail:'X · vela / remo',map:'Y · mapa',
  jewel:'START · menú de pausa',back:'SELECT · volver / reiniciar'
};
type KeySpec={key:string;code:string;keyCode:number};
const keys:Record<string,KeySpec> = {
  up:{key:'ArrowUp',code:'ArrowUp',keyCode:38},down:{key:'ArrowDown',code:'ArrowDown',keyCode:40},
  left:{key:'ArrowLeft',code:'ArrowLeft',keyCode:37},right:{key:'ArrowRight',code:'ArrowRight',keyCode:39},
  action:{key:' ',code:'Space',keyCode:32},jump:{key:'Shift',code:'ShiftLeft',keyCode:16},
  volcanoJump:{key:'w',code:'KeyW',keyCode:87},sail:{key:'v',code:'KeyV',keyCode:86},map:{key:'m',code:'KeyM',keyCode:77},
  jewel:{key:'j',code:'KeyJ',keyCode:74},back:{key:'Escape',code:'Escape',keyCode:27},
  reset:{key:'r',code:'KeyR',keyCode:82},confirm:{key:'Enter',code:'Enter',keyCode:13}
};
const storageKey=(pad:Gamepad)=>'arkanis:gamepad:v1:'+pad.id;
function getProfile(pad:Gamepad):PadProfile|undefined{
  try{const p=JSON.parse(localStorage.getItem(storageKey(pad))??'null');if(validProfile(p))return p;}catch{}
  return pad.mapping==='standard'?standardSnesProfile:undefined;
}
function keyboardEvent(spec:KeySpec,down:boolean):KeyboardEvent{
  const ev=new KeyboardEvent(down?'keydown':'keyup',{...spec,bubbles:true,cancelable:true});
  // Phaser consumes legacy keyCode. Some browsers ignore it in the constructor.
  if(ev.keyCode!==spec.keyCode)Object.defineProperty(ev,'keyCode',{value:spec.keyCode});
  return ev;
}

/** One bridge for every scene; reuse existing keyboard logic rather than duplicate game mechanics. */
export function installGamepadSupport(game:Phaser.Game):void{
  if(typeof navigator.getGamepads!=='function')return;
  let pad:Gamepad|undefined,profile:PadProfile|undefined,padIdentity='',sceneKey='',raf=0,armed=false;
  const virtual=new Map<number,KeySpec>(),physical=new Set<number>();
  let previous=new Set<PadCommand>(),modalInput=false;
  let calibrating=false,pausedByUs=false,step=-1,neutral:PadSnapshot|undefined;
  let draft:PadProfile={},waitRelease=false;

  const launch=document.createElement('button');
  launch.className='gamepad-launch';launch.type='button';launch.hidden=true;launch.textContent='🎮 Mando';
  launch.title='Configurar el mando USB';
  document.body.append(launch);
  const overlay=document.createElement('div');overlay.className='gamepad-overlay';overlay.hidden=true;
  const dialog=document.createElement('section');dialog.className='gamepad-dialog';dialog.setAttribute('role','dialog');
  dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label','Configurar mando USB');
  const title=document.createElement('h2');title.textContent='Mando de Arkanis';
  const info=document.createElement('p');info.className='gamepad-device';
  const prompt=document.createElement('p');prompt.className='gamepad-step';prompt.setAttribute('aria-live','polite');
  const legend=document.createElement('p');legend.textContent='A acción · B salto · X vela/remo · Y mapa · START pausa · SELECT volver/reiniciar';
  const buttons=document.createElement('div');buttons.className='gamepad-dialog-buttons';
  const start=document.createElement('button');start.type='button';start.textContent='Empezar calibración';
  const skip=document.createElement('button');skip.type='button';skip.textContent='Omitir';skip.hidden=true;
  const close=document.createElement('button');close.type='button';close.textContent='Cerrar';
  buttons.append(close,skip,start);dialog.append(title,info,prompt,legend,buttons);overlay.append(dialog);document.body.append(overlay);
  const keyDown=(e:KeyboardEvent)=>{
    if(!e.isTrusted)return;
    if(calibrating){if(e.key==='Escape')closeDialog();e.stopImmediatePropagation();return;}
    physical.add(e.keyCode);
  };
  const keyUp=(e:KeyboardEvent)=>{
    if(!e.isTrusted)return;
    physical.delete(e.keyCode);
    if(calibrating||virtual.has(e.keyCode))e.stopImmediatePropagation();
  };
  window.addEventListener('keydown',keyDown,true);window.addEventListener('keyup',keyUp,true);
  function releaseVirtual():void{
    for(const spec of virtual.values())if(!physical.has(spec.keyCode))window.dispatchEvent(keyboardEvent(spec,false));
    virtual.clear();
  }
  function disarm():void{releaseVirtual();armed=false;previous.clear();modalInput=false;}
  function showStep():void{
    if(step<0){
      prompt.textContent='Suelta todos los botones y la cruceta. Después pulsa Empezar calibración.';
      start.hidden=false;skip.hidden=true;return;
    }
    start.hidden=true;skip.hidden=step<8||waitRelease;
    prompt.textContent=waitRelease?'Bien. Suelta el control para continuar.':`Paso ${step+1}/${PAD_COMMANDS.length}: pulsa ${labels[PAD_COMMANDS[step]]}.`;
  }
  function openDialog():void{
    if(calibrating||!pad||game.isPaused)return;
    disarm();calibrating=true;draft={};step=-1;neutral=undefined;waitRelease=false;
    pausedByUs=!game.isPaused;if(pausedByUs)game.pause();
    info.textContent=pad.id;overlay.hidden=false;close.textContent='Cerrar';
    showStep();start.focus();
  }
  function closeDialog():void{
    if(!calibrating)return;
    calibrating=false;overlay.hidden=true;disarm();
    if(pausedByUs){pausedByUs=false;game.resume();}
    launch.blur();
  }
  function advance():void{
    step++;waitRelease=false;
    if(step>=PAD_COMMANDS.length){
      if(!pad||!validProfile(draft)){step=-1;showStep();return;}
      profile=draft;
      try{localStorage.setItem(storageKey(pad),JSON.stringify(profile));}catch{}
      closeDialog();launch.textContent='🎮 Mando listo';return;
    }
    showStep();
  }
  launch.onclick=openDialog;close.onclick=closeDialog;
  start.onclick=()=>{
    if(!pad)return;
    if(pad.buttons.some(b=>b.pressed||b.value>=.6)){prompt.textContent='Suelta todos los botones y vuelve a pulsar Empezar.';return;}
    neutral=copyPad(pad);draft={};step=0;waitRelease=false;showStep();
  };
  skip.onclick=()=>{if(step>=8&&!waitRelease)advance();};
  function calibrate(current:Gamepad):void{
    if(step<0||!neutral)return;
    if(waitRelease){if(padIsNeutral(current,neutral))advance();return;}
    const binding=detectBinding(current,neutral);
    if(!binding)return;
    if(Object.values(draft).some(existing=>existing&&sameBinding(existing,binding))){
      prompt.textContent='Ese control ya está asignado. Suéltalo y pulsa '+labels[PAD_COMMANDS[step]]+'.';return;
    }
    draft[PAD_COMMANDS[step]]=binding;waitRelease=true;showStep();
  }
  function poll():void{
    raf=requestAnimationFrame(poll);
    let list:Gamepad[]=[];
    try{list=Array.from(navigator.getGamepads()).filter((p):p is Gamepad=>!!p&&p.connected);}catch{}
    const current=list.find(p=>p.index===pad?.index&&p.id===pad?.id)??list[0];
    const identity=current?`${current.index}:${current.id}`:'';
    if(identity!==padIdentity){
      closeDialog();disarm();padIdentity=identity;pad=current;profile=current?getProfile(current):undefined;
      launch.hidden=!current;
      launch.textContent=profile?'🎮 Mando listo':'🎮 Configurar mando';
      if(current&&!profile)openDialog();
    }
    pad=current;
    if(!current)return;
    if(calibrating){calibrate(current);return;}
    if(!profile||document.hidden||!document.hasFocus()){disarm();return;}
    const active=game.scene.getScenes(true,true)[0]?.scene.key??'';
    const pressed=readPad(current,profile,profile===standardSnesProfile);
    if(active!==sceneKey){sceneKey=active;disarm();}
    // Never carry an action through a scene change, a modal or reconnection.
    if(!armed){if(!pressed.size)armed=true;return;}
    const consumed=handleAdventurePad(game,pressed,previous);
    previous=pressed;
    if(consumed||game.isPaused){
      releaseVirtual();modalInput=true;return;
    }
    if(modalInput){
      if(!pressed.size)modalInput=false;
      return;
    }
    const next=new Map<number,KeySpec>();
    for(const command of pressed){
      // 'jewel' is the stored v1 START slot. Keep it to preserve USB calibrations.
      if(command==='jewel')continue;
      let name:string=command;
      if(command==='action'&&active==='DesertMarketScene')name='confirm';
      if(command==='action'&&active==='JewelInventoryScene')name='jewel';
      if(command==='jump'&&active==='FireVolcanoScene')name='volcanoJump';
      if(command==='back'&&(active==='TrainingScene'||active==='FireWorkshopScene'))name='reset';
      // SELECT must not accidentally leave the volcano challenge.
      if(command==='back'&&active==='FireVolcanoScene')continue;
      const spec=keys[name];
      if(spec)next.set(spec.keyCode,spec);
    }
    for(const [code,spec] of virtual)if(!next.has(code)&&!physical.has(code))window.dispatchEvent(keyboardEvent(spec,false));
    for(const [code,spec] of next)if(!virtual.has(code)&&!physical.has(code))window.dispatchEvent(keyboardEvent(spec,true));
    virtual.clear();for(const [code,spec] of next)virtual.set(code,spec);
  }
  function blur():void{physical.clear();disarm();}
  window.addEventListener('blur',blur);
  document.addEventListener('visibilitychange',blur);
  raf=requestAnimationFrame(poll);
  game.events.once('destroy',()=>{
    cancelAnimationFrame(raf);closeDialog();disarm();launch.remove();overlay.remove();
    window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',blur);
    window.removeEventListener('keydown',keyDown,true);window.removeEventListener('keyup',keyUp,true);
  });
}
