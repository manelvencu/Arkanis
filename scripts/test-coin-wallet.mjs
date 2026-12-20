import assert from 'node:assert/strict';
import { DESERT_ROUTE_COINS, DESERT_WALKABLE_CELLS } from '../src/desertWalkableGrid.ts';
import { claimCoins, getCoinBalance, hasCoinClaim, observeCoinBalance, spendCoins } from '../src/coinWallet.ts';
import { resetVillageProgress, setVillageEnergy, getVillageProgress, collectVillageCabinCoin,
  hasVillageCabinCoin, grantTempleReward, purchaseDesertCarpet,
  hasUsableDesertCarpet, useDesertCarpetInMaze, canEnterDesertMaze } from '../src/villageProgress.ts';

resetVillageProgress();
const displayed = [];
const unsubscribe = observeCoinBalance(value => displayed.push(value));
assert.equal(getCoinBalance(), 0);
assert(!claimCoins('training:coin-0', Number.NaN));
assert(!claimCoins('training:coin-0', -1));
assert(claimCoins('training:coin-0', 1));
assert(claimCoins('training:strength-reward', 1));
assert(!claimCoins('training:strength-reward', 1), 'Cannot farm the strength reward by retrying ZE');
assert(hasCoinClaim('training:coin-0'));
setVillageEnergy(81);
assert.equal(getVillageProgress().coins, 2, 'Energy transfers may not overwrite the wallet');
assert(collectVillageCabinCoin(0));
assert(hasVillageCabinCoin(0));
assert(!collectVillageCabinCoin(0), 'Returning to an Aldea cabin cannot credit the same coin again');
assert.equal(getCoinBalance(), 3);
assert.equal(purchaseDesertCarpet(40), 'insufficient');
assert.equal(canEnterDesertMaze(), false, 'no test carpet on ordinary or developer entry');
assert(grantTempleReward(30));
assert(!grantTempleReward(30), 'King gives the reward once per adventure');
assert.equal(getCoinBalance(), 33);
for (let i = 1; i < 10; ++i) assert(collectVillageCabinCoin(i));
assert.equal(getCoinBalance(), 42);
assert(!claimCoins('invalid', Number.MAX_SAFE_INTEGER));
assert(!spendCoins(Number.NaN));
assert(!spendCoins(43));
assert.equal(purchaseDesertCarpet(40), 'purchased');
assert.equal(getCoinBalance(), 2);
assert.equal(purchaseDesertCarpet(40), 'owned');
assert.equal(getCoinBalance(), 2);
assert(hasUsableDesertCarpet());
assert(canEnterDesertMaze());
assert(useDesertCarpetInMaze());
assert(!hasUsableDesertCarpet());
assert(canEnterDesertMaze(), 'a carpet already on the pit stays in place on reentry');
assert.equal(getCoinBalance(), 2, 'using or revisiting the placed carpet does not refund the price');
unsubscribe();
resetVillageProgress();
assert.equal(getVillageProgress().coins, 0);
assert(!hasCoinClaim('training:coin-0'));
assert(!hasVillageCabinCoin(0));
assert(!hasUsableDesertCarpet());
assert(claimCoins('training:coin-0', 1), 'A new character may earn the same coins anew');
assert.deepEqual(displayed, [0, 1, 2, 3, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 2]);

resetVillageProgress();
const visited = new Set(['5:12']), queue = [[5,12]];
for(let k=0;k<queue.length;k++) {
  const [c,f]=queue[k];
  for(const [dc,df] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const next=[c+dc,f+df], key=next.join(':');
    if(DESERT_WALKABLE_CELLS.has(key) && !visited.has(key)) {visited.add(key);queue.push(next);}
  }
}
assert(visited.has('59:18') && visited.has('18:6'), 'shop and temple reachable from entry');
for(const {id,c,f} of DESERT_ROUTE_COINS) {
  assert(visited.has(c+':'+f),'desert route coin reachable');
  assert(claimCoins(id,1));
  assert.equal(claimCoins(id,1),false);
}
assert(grantTempleReward(30));
assert.equal(getCoinBalance(),40);
assert.equal(purchaseDesertCarpet(),'purchased');
assert.equal(getCoinBalance(),0);
assert(canEnterDesertMaze());

console.log('Coin wallet: one balance, one-time awards, real debit, retry, and adventure reset verified.');
