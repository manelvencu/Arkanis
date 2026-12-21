import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import {
  installTouchControlsShortcut, isTouchControlsShortcut, onTouchControlsHidden,
  registerTouchControl, touchControlsVisible, TOUCH_VISIBILITY_STORAGE_KEY
} from '../src/touchControlVisibility.ts';

const original={isTrusted:true,code:'KeyT',ctrlKey:true,altKey:true,shiftKey:false,metaKey:false,
  getModifierState:()=>false};
assert(isTouchControlsShortcut(original));
for(const overrides of [{shiftKey:true},{metaKey:true},{ctrlKey:false},{altKey:false},{isTrusted:false},
  {code:'KeyK'},{getModifierState:()=>true}]) assert(!isTouchControlsShortcut({...original,...overrides}));

const handlers = new Map(), storage = new Map();
globalThis.window = {
  addEventListener(name, fn) { handlers.set(name,fn); },
  removeEventListener(name, fn) { if(handlers.get(name)===fn) handlers.delete(name); },
  localStorage:{ getItem:key=>storage.get(key), setItem:(key,value)=>storage.set(key,value) }
};
const game={events:new EventEmitter()};
const scene={events:new EventEmitter()};
let resets=0;
onTouchControlsHidden(scene,()=>resets++);
const makeVisual=()=>Object.assign(new EventEmitter(),{
  visible:true,setVisible(value){this.visible=value;return this;}
});
const always = makeVisual();
const configured=registerTouchControl(makeVisual());
const context=registerTouchControl(makeVisual().setVisible(false));
const fire = (repeat=false)=>{
  let seen=0;
  handlers.get('keydown')({...original,repeat,preventDefault:()=>seen++,stopImmediatePropagation:()=>seen++});
  assert.equal(seen,2);
};
installTouchControlsShortcut(game);
assert(touchControlsVisible());
fire();
assert.deepEqual([touchControlsVisible(),configured.visible,context.visible,always.visible,resets],[false,false,false,true,1]);
assert.equal(storage.get(TOUCH_VISIBILITY_STORAGE_KEY),'false');
assert.equal(registerTouchControl(makeVisual()).visible,false);
context.setVisible(true);
assert.equal(context.visible,false,'scene intent cannot override hidden controls');
fire(true);
assert(!touchControlsVisible(),'do not toggle on key repeat');
fire();
assert.deepEqual([configured.visible,context.visible,always.visible,resets],[true,true,true,1]);
context.setVisible(false);
scene.events.emit('shutdown');
fire();
assert.equal(resets,1,'no stale scene callback after shutdown');
game.events.emit('destroy');
assert(!handlers.size);
const reboot={events:new EventEmitter()};
installTouchControlsShortcut(reboot);
assert(!touchControlsVisible(),'a new game reads the persisted preference');
fire();
assert.equal(context.visible,false,'phase-hidden buttons stay hidden after showing the overlay');
console.log('Touch toggle: trusted chord only, repeat guard, persistence, no menu changes, phase visibility and lifecycle.');

const resumedScene={events:new EventEmitter()};
let pauseResets=0;
onTouchControlsHidden(resumedScene,()=>pauseResets++);
const control=registerTouchControl(makeVisual());
resumedScene.events.emit('adventure-pause-input-clear');
assert.equal(pauseResets,1,'pausing releases touch input');
assert.equal(control.visible,true,'pausing does not change the touch visibility preference');
resumedScene.events.emit('shutdown');
resumedScene.events.emit('adventure-pause-input-clear');
assert.equal(pauseResets,1,'the pause reset is removed on scene shutdown');
