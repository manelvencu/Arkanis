import assert from 'node:assert/strict';
import { activateSaveTotem, getActiveSaveTotem, restartAdventureAtSaveTotem } from '../src/adventureSaveTotem.ts';
import { getVillageProgress, getCollectedFragmentCount, resetVillageProgress } from '../src/villageProgress.ts';
import { claimCoins, getCoinBalance, hasCoinClaim } from '../src/coinWallet.ts';

resetVillageProgress();
getVillageProgress().fireFragmentObtained = true;
assert.equal(restartAdventureAtSaveTotem(), undefined);
assert.equal(getCollectedFragmentCount(), 0);

let state = getVillageProgress();
state.fragmentHolderReceived = true;
claimCoins('fire:before-totem', 20);
state.desertCarpetPurchased = true;
activateSaveTotem('fire');
assert.equal(getActiveSaveTotem(), 'fire');
state.fireFragmentObtained = true;
state.seaFragmentObtained = true;
state.desertCarpetUsedInMaze = true;
state.emeraldShore = {};
state.energy = 0;
claimCoins('fire:after-totem', 24);
activateSaveTotem('fire'); // touching the same active anchor is not a new save
assert.equal(restartAdventureAtSaveTotem(), 'fire');
assert.notEqual(state, getVillageProgress(), 'area WeakMaps must be empty after death');
assert.equal(getCoinBalance(), 0);
assert.equal(hasCoinClaim('fire:before-totem'), false);
assert.equal(hasCoinClaim('fire:after-totem'), false);
assert.equal(getVillageProgress().energy, 100);
assert.equal(getVillageProgress().fragmentHolderReceived, true);
assert.equal(getCollectedFragmentCount(), 0);
assert.equal(getVillageProgress().desertCarpetPurchased, false);
assert.equal(getVillageProgress().desertCarpetUsedInMaze, false);
assert.equal(getVillageProgress().emeraldShore, undefined);

for (const key of ['fireFragmentObtained', 'desertFragmentObtained', 'seaFragmentObtained']) {
  getVillageProgress()[key] = true;
}
activateSaveTotem('island');
getVillageProgress().islandFragmentObtained = true;
getVillageProgress().frozenFragmentObtained = true;
claimCoins('island:test', 8);
assert.equal(restartAdventureAtSaveTotem(), 'island');
assert.equal(getActiveSaveTotem(), 'island');
assert.equal(getCoinBalance(), 0);
assert.equal(getCollectedFragmentCount(), 3);
assert.equal(getVillageProgress().seaFragmentObtained, true);
assert.equal(getVillageProgress().islandFragmentObtained, false);
assert.equal(getVillageProgress().frozenFragmentObtained, false);
assert.equal(restartAdventureAtSaveTotem(), 'island');
assert.equal(getActiveSaveTotem(), 'island');
assert.equal(getCollectedFragmentCount(), 3);
resetVillageProgress();
assert.equal(getActiveSaveTotem(), undefined);
assert.equal(getCollectedFragmentCount(), 0);
console.log('Save totems: last activation, repeat defeats, empty inventory/wallet, rollback of unsaved fragments and fresh adventure.');
