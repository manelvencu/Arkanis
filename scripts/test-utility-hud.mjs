import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fireUtilityItems, UTILITY_ART, visibleUtilityItems } from '../src/utilityHudItems.ts';

assert.deepEqual(visibleUtilityItems({}), []);
assert.deepEqual(visibleUtilityItems({machete:true,whip:false,lamp:true}).map(o=>[o.id,o.label]), [['machete',''],['lamp','']]);
const fire={tiles:3};
const tiles=()=>visibleUtilityItems(fireUtilityItems(fire)).map(o=>[o.id,o.label]);
assert.deepEqual(tiles(),[['frost-tile','×3']]);
fire.tiles=1;
assert.deepEqual(tiles(),[['frost-tile','']]);
fire.tiles=0;
assert.deepEqual(tiles(),[]);
// An old in-memory progress snapshot cannot put the retired power back in the HUD.
assert.deepEqual(visibleUtilityItems(fireUtilityItems({tiles:0,forgePulseOwned:true})), []);
assert.deepEqual(visibleUtilityItems({carpet:false,prism:0,whip:-1,lamp:NaN}),[]);
assert.deepEqual(visibleUtilityItems({carpet:true}).map(o=>o.label),['']);
assert.deepEqual(visibleUtilityItems({'forest-offerings':1,'raft-fiber':0,'basalt-scale':3}).map(o=>[o.id,o.label]),
  [['forest-offerings',''],['basalt-scale','×3']]);
for (const [asset] of Object.values(UTILITY_ART)) assert(existsSync(new URL('../public/'+asset.slice(2), import.meta.url)),asset);
console.log('Utility HUD: zero hidden, one unnumbered, stacked quantities, scope projections and all artwork.');
