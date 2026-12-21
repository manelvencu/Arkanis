import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ADVENTURE_HEART_IDS, MAX_ADVENTURE_LIVES, claimAdventureHeart, getAdventureLives,
  hasClaimedAdventureHeart, loseAdventureLife, observeAdventureLives
} from '../src/adventureLives.ts';
import { claimCoins, getCoinBalance } from '../src/coinWallet.ts';
import {
  getVillageProgress, grantFragmentHolderFromPriest, obtainFireFragment, obtainIslandFragment,
  purchaseDesertCarpet, resetVillageProgress
} from '../src/villageProgress.ts';
import { activateSaveTotem, restartAdventureAtSaveTotem } from '../src/adventureSaveTotem.ts';

assert.equal(MAX_ADVENTURE_LIVES,3);
assert.deepEqual(ADVENTURE_HEART_IDS,['fire','island','mountain','river']);
const counts=[];
const stop=observeAdventureLives(value=>counts.push(value));
assert.equal(getAdventureLives(),3);
assert.equal(claimAdventureHeart('fire'),false,'full health of lives does not consume a pickup');
assert.equal(hasClaimedAdventureHeart('fire'),false);
const run=getVillageProgress();
grantFragmentHolderFromPriest();
obtainFireFragment();
activateSaveTotem('island');
claimCoins('life-fixture-coins',54);
assert.equal(purchaseDesertCarpet(),'purchased');
obtainIslandFragment();
assert.equal(loseAdventureLife(),'retry');
assert.equal(getAdventureLives(),2);
assert.equal(getVillageProgress(),run,'ordinary retry preserves the same run and all its scene progress');
assert.equal(getVillageProgress().energy,100);
assert.equal(getCoinBalance(),14);
assert(run.desertCarpetPurchased);
assert(run.fireFragmentObtained);
assert(run.islandFragmentObtained);
assert(claimAdventureHeart('fire'));
assert(hasClaimedAdventureHeart('fire'));
assert.equal(getAdventureLives(),3);
assert.equal(loseAdventureLife(),'retry');
assert.equal(claimAdventureHeart('fire'),false,'the same heart stays used after a later death');
assert.equal(getAdventureLives(),2);
assert.equal(loseAdventureLife(),'retry');
assert.equal(getAdventureLives(),1);
assert.equal(loseAdventureLife(),'game-over');
assert.equal(getAdventureLives(),0);
assert.equal(getVillageProgress().energy,0);
assert.equal(loseAdventureLife(),'game-over');
assert.equal(claimAdventureHeart('river'),false,'a pickup cannot revive after the final life is lost');
assert.equal(restartAdventureAtSaveTotem(),'island');
assert.equal(getAdventureLives(),3);
assert.equal(hasClaimedAdventureHeart('fire'),false);
assert.equal(getCoinBalance(),0);
assert.equal(getVillageProgress().energy,100);
assert(getVillageProgress().fireFragmentObtained);
assert(!getVillageProgress().islandFragmentObtained);
assert(!getVillageProgress().desertCarpetPurchased);
stop();
loseAdventureLife();
resetVillageProgress();
assert.equal(getAdventureLives(),3);
assert.deepEqual(counts,[3,2,3,2,1,0,3]);
assert.match(readFileSync(new URL('../public/assets/ui/hud/life-heart-golden-stone.svg',import.meta.url),'utf8'), /viewBox="0 0 128 128"/);
console.log('Adventure lives: three lives and lethal retry restores energy; loot/story retained until Game Over; hearts one-use; totem/new-run reset and live counter.');
