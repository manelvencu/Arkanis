import assert from 'node:assert/strict';
import {copyPad,detectBinding,padIsNeutral,readPad,sameBinding,standardSnesProfile,validProfile} from '../src/gamepadBindings.ts';
const pad=(axes=[0,0],buttons=[])=>({axes,buttons:Array.from({length:16},(_,i)=>({pressed:buttons.includes(i),value:buttons.includes(i)?1:0}))});
assert.deepEqual([...readPad(pad([0,0],[1,0,3,2,9,8,12,15]),standardSnesProfile,true)],['up','right','action','jump','sail','map','jewel','back']);
assert.deepEqual([...readPad(pad([-.8,.9]),standardSnesProfile,true)],['left','down']);
const neutral=copyPad(pad());
const calibrated={};
for(const [name,axes,buttons] of [
  ['up',[0,-1],[]],['down',[0,1],[]],['left',[-1,0],[]],['right',[1,0],[]],
  ['action',[0,0],[1]],['jump',[0,0],[2]],['sail',[0,0],[0]],['map',[0,0],[3]],
  ['jewel',[0,0],[7]],['back',[0,0],[6]]
]){
  const input=pad(axes,buttons),binding=detectBinding(input,neutral);
  assert(binding);assert(!Object.values(calibrated).some(b=>sameBinding(b,binding)));
  calibrated[name]=binding;assert(!padIsNeutral(input,neutral));assert(padIsNeutral(pad(),neutral));
}
assert(validProfile(calibrated));
assert.deepEqual([...readPad(pad([-1,-1],[1,2]),calibrated)],['up','left','action','jump']);
assert.deepEqual([...readPad(neutral,calibrated)],[]);
assert(!validProfile({up:{kind:'axis',index:0,rest:0,value:0}}));
assert.deepEqual(readPad(pad([.1,-.2]),calibrated),new Set());
console.log('Gamepad: standard SNES positions, generic axis/button calibration, diagonal and neutral OK');
const hat=Object.fromEntries([['up',-1],['right',-3/7],['down',1/7],['left',5/7]].map(([name,value])=>[name,{kind:'axis',index:0,rest:3.285714,value}]));
assert.deepEqual([...readPad(pad([-5/7]),hat)],['up','right']);
assert.deepEqual([...readPad(pad([1]),hat)],['up','left']);
assert.deepEqual([...readPad(pad([3.285714]),hat)],[]);
console.log('Generic POV hat diagonals and neutral OK');
