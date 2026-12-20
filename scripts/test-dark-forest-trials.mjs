import assert from 'node:assert/strict';
import {
  BALANCE_ROUNDS, FOREST_NOTES, MELODY_LENGTHS, DUENDE_ROUND_COUNT,
  balanceWeight, createForestPairs, duendeRound, forestMelody, revealForestPair
} from '../src/darkForestTrials.ts';
let seed=417;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)>>>0)/4294967296;
for(let n=0;n<100;n++)for(let level=0;level<DUENDE_ROUND_COUNT;level++){
  const plan=duendeRound(level,rand),position=[0,1,2];
  assert.equal(plan.swaps.length,4+level*2);
  for(const [a,b] of plan.swaps){assert.notEqual(a,b);[position[a],position[b]]=[position[b],position[a]];}
  assert.equal(position[plan.answer],plan.start,'the correct jar tracks the actor through every swap');
}
for(const {weights,target} of BALANCE_ROUNDS){
  let options=0;
  for(let subset=0;subset<1<<weights.length;subset++){
    const selected=new Set(weights.flatMap((_,i)=>subset&(1<<i)?[i]:[]));
    if(balanceWeight(weights,selected)===target){assert(selected.size>=2&&selected.size<weights.length);options++;}
  }
  assert(options>0,'every target must have at least one reachable exact weight');
}
assert.equal(new Set(FOREST_NOTES.map(x=>x.symbol)).size,4);
assert.equal(new Set(FOREST_NOTES.map(x=>x.hz)).size,4);
for(let round=0;round<MELODY_LENGTHS.length;round++){
  const melody=forestMelody(round,rand);
  assert.equal(melody.length,MELODY_LENGTHS[round]);
  assert.equal(new Set(melody).size,Math.min(melody.length,4));
}
const deck=createForestPairs(rand);
assert.equal(deck.values.length,12);
const first=0,other=deck.values.findIndex(v=>v!==deck.values[first]);
assert.equal(revealForestPair(deck,first),'first');
assert.equal(revealForestPair(deck,first),'ignored');
assert.equal(revealForestPair(deck,other),'miss');
assert.equal(revealForestPair(deck,7),'ignored','no third flip before the mismatch is hidden');
deck.showing=[];
for(let face=0;face<6;face++){
  const [a,b]=deck.values.flatMap((v,i)=>v===face?[i]:[]);
  assert.equal(revealForestPair(deck,a),'first');
  assert.equal(revealForestPair(deck,b),face===5?'complete':'match');
}
assert.equal(deck.matched.size,12);
console.log('Dark forest trials: animated swap answer, all balance solutions, audible/visible melody identity, and locked two-card matching.');
