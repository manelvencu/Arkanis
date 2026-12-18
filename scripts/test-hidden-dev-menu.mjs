import assert from 'node:assert/strict';
import { isHiddenDevShortcut } from '../src/hiddenDevMenu.ts';
const chord={isTrusted:true,code:'KeyK',ctrlKey:true,altKey:true,shiftKey:true,metaKey:false,repeat:false};
assert(isHiddenDevShortcut(chord));
for(const key of ['isTrusted','ctrlKey','altKey','shiftKey'])
  assert(!isHiddenDevShortcut({...chord,[key]:false}));
assert(!isHiddenDevShortcut({...chord,metaKey:true}));
assert(!isHiddenDevShortcut({...chord,code:'KeyJ'}));
console.log('Development entry: exact trusted chord only.');
