import assert from 'node:assert/strict';
import {
  getCollectedFragmentCount, getVillageProgress, obtainCrocodileFragment, resetVillageProgress,
  seedPriorFragmentsForDevJump, setVillageEnergy
} from '../src/villageProgress.ts';
import { activateSaveTotem, getActiveSaveTotem, restartAdventureAtSaveTotem } from '../src/adventureSaveTotem.ts';
import { claimCoins, getCoinBalance } from '../src/coinWallet.ts';

resetVillageProgress();
seedPriorFragmentsForDevJump(6);
assert.equal(getCollectedFragmentCount(),6,'river developer entry grants only the six prior fragments');
assert(!getVillageProgress().crocodileFragmentObtained);
activateSaveTotem('dark-forest');
setVillageEnergy(54);
assert(claimCoins('river:fixture',16));
assert(obtainCrocodileFragment());
assert.equal(obtainCrocodileFragment(),false,'the altar can only add the seventh fragment once');
assert.equal(getCollectedFragmentCount(),7);
assert.equal(getCoinBalance(),16);
assert.equal(getVillageProgress().energy,54);
assert.equal(restartAdventureAtSaveTotem(),'dark-forest');
assert.equal(getActiveSaveTotem(),'dark-forest');
assert.equal(getCollectedFragmentCount(),6,'a newly earned river shard unwinds to the last saved count');
assert.equal(getCoinBalance(),0);
assert.equal(getVillageProgress().energy,100);
resetVillageProgress();
assert.equal(getCollectedFragmentCount(),0);
console.log('Crocodile River: sixth prior shard seeded, seventh earned once, no wallet/energy change, normal rollback.');
