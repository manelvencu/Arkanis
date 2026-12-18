import type * as Phaser from 'phaser';
import type { CharacterId } from './gameData';
import { DEV_MODE } from './devMode.ts';

const MODIFIERS = new Set(['Control','Alt','AltGraph','Shift','Meta']);
const ANY_KEY_SCENES = new Set(['IntroScene','WorldMapScene','DesertJewelRevealScene']);
type DevShortcutEvent = Pick<KeyboardEvent,'isTrusted'|'code'|'ctrlKey'|'altKey'|'shiftKey'|'metaKey'|'repeat'>;

/** Deliberately not advertised on any game screen. This is a convenience
 * shortcut rather than authorization: browser game code is inspectable. */
export function isHiddenDevShortcut(event:DevShortcutEvent):boolean {
  return event.isTrusted && event.ctrlKey && event.altKey && event.shiftKey && !event.metaKey && event.code==='KeyK';
}
export function installHiddenDevMenu(game:Phaser.Game):void {
  if(!DEV_MODE)return;
  const onKey=(event:KeyboardEvent)=>{
    if(!event.isTrusted||game.isPaused)return;
    const source=game.scene.getScenes(true,true)[0];
    if(!source)return;
    if(!isHiddenDevShortcut(event)){
      // Do not advance an "any key" cinematic while composing the shortcut.
      // Also avoid triggering a training jump when adding Shift to the chord.
      if(MODIFIERS.has(event.key)&&(ANY_KEY_SCENES.has(source.scene.key)||
         (event.key==='Shift'&&event.ctrlKey&&event.altKey)))event.stopImmediatePropagation();
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    if(event.repeat||source.scene.key==='DevMenuScene'||source.scene.isActive('DevMenuScene'))return;
    const runtime=source as Phaser.Scene & {characterId?:CharacterId};
    source.events.emit('prepare-development-menu');
    source.scene.sleep();
    source.scene.launch('DevMenuScene',{sourceSceneKey:source.scene.key,characterId:runtime.characterId??'tiana'});
  };
  window.addEventListener('keydown',onKey,true);
  game.events.once('destroy',()=>window.removeEventListener('keydown',onKey,true));
}
