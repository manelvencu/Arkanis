/** Pure puzzle rules shared by the forest trial scene and its headless tests. */
export const FOREST_PAIR_NAMES = [
  'Hoja', 'Luna', 'Huella', 'Pluma', 'Seta', 'Gota'
] as const;
export const FOREST_NOTES = [
  { symbol:'◆', name:'Rombo', hz:261.63, color:0x79c6af },
  { symbol:'●', name:'Círculo', hz:329.63, color:0xf8c278 },
  { symbol:'▲', name:'Triángulo', hz:392, color:0xbcacef },
  { symbol:'✦', name:'Estrella', hz:523.25, color:0xe79888 },
] as const;

export function shuffleForest<T>(source: readonly T[], random= Math.random): T[] {
  const values = [...source];
  for (let i=values.length-1;i>0;i--) {
    const j = Math.floor(random()*(i+1));
    [values[i],values[j]]=[values[j],values[i]];
  }
  return values;
}

const JAR_SWAPS = [[0,1],[1,2],[0,2]] as const;
export const DUENDE_ROUND_COUNT = 3;
export function duendeRound(round:number, random=Math.random): { start:number; swaps: [number,number][]; answer:number } {
  const start = Math.floor(random()*3);
  let answer=start, previous=-1;
  const swaps:[number,number][]=[];
  for(let i=0;i<4+round*2;i++){
    const choices=[0,1,2].filter(n=>n!==previous);
    previous=choices[Math.floor(random()*choices.length)];
    const [a,b]=JAR_SWAPS[previous];
    swaps.push([a,b]);
    if(answer===a) answer=b; else if(answer===b) answer=a;
  }
  return {start,swaps,answer};
}

export const BALANCE_ROUNDS = [
  { weights:[1,2,4,7,9,13], target:12 },
  { weights:[2,3,6,8,11,17], target:21 },
  { weights:[3,5,8,11,14,24], target:27 },
] as const;
export function balanceWeight(weights: readonly number[], selection: ReadonlySet<number>): number {
  return weights.reduce((sum,w,i)=>sum+(selection.has(i)?w:0),0);
}

export const MELODY_LENGTHS=[3,5,6] as const;
export function forestMelody(round:number,random=Math.random):number[] {
  const length=MELODY_LENGTHS[round]??MELODY_LENGTHS[0];
  const startingNotes=shuffleForest([0,1,2,3],random).slice(0,Math.min(length,4));
  return shuffleForest([...startingNotes,...Array.from({length:Math.max(0,length-4)},()=>Math.floor(random()*4))],random);
}

export type ForestPairs = { values: number[]; matched:Set<number>; showing:number[] };
export function createForestPairs(random=Math.random):ForestPairs {
  const faces=Array.from(FOREST_PAIR_NAMES,(_,i)=>i);
  return {values:shuffleForest([...faces,...faces],random),matched:new Set(),showing:[]};
}
export function revealForestPair(state:ForestPairs,index:number):'ignored'|'first'|'miss'|'match'|'complete' {
  if(!Number.isInteger(index)||index<0||index>=state.values.length||state.matched.has(index)||
     state.showing.includes(index)||state.showing.length>=2) return 'ignored';
  state.showing.push(index);
  if(state.showing.length<2)return 'first';
  if(state.values[state.showing[0]]!==state.values[state.showing[1]])return 'miss';
  for(const revealed of state.showing)state.matched.add(revealed);
  state.showing=[];
  return state.matched.size===state.values.length?'complete':'match';
}
