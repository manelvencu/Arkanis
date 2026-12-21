import assert from 'node:assert/strict';
import {
  createMountainState,advanceMountain,mountainWind,mountainGustMode,mountainSection,mountainHazardView,
  MOUNTAIN_CAMERA_WIDTH,MOUNTAIN_WIDTH,MOUNTAIN_TERRAIN,MOUNTAIN_SECTIONS,MOUNTAIN_CLIMBS,
  MOUNTAIN_LOGS,MOUNTAIN_COVERS,MOUNTAIN_IGLOO,MOUNTAIN_GATE,MOUNTAIN_CHECKPOINTS,
  MOUNTAIN_HAZARDS,MOUNTAIN_BONUS_COINS,MOUNTAIN_RECOVERY_HEART,ROD_PARTS
} from '../src/frozenMountainCourse.ts';

const tick=(s,n,input={})=>{
  for(let i=0;i<n;i++)advanceMountain(s,1/60,{...input,jump:input.jump&&i===0,action:input.action&&i===0});
};
const until=(s,condition,input={},max=950)=>{
  for(let n=0;n<max&&!condition();n++)tick(s,1,typeof input==='function'?input(s):input);
  assert(condition(),`target not reached: ${mountainSection(s.x).id} x=${s.x.toFixed(1)} y=${s.feet.toFixed(1)} vx=${s.vx.toFixed(1)} climb=${s.climb} falls=${s.falls} (${s.note})`);
};
const to=(s,x,input={})=>until(s,()=>s.x>=x,{move:1,...input});
const land=(s,input={})=>until(s,()=>s.grounded,input,150);
const jump=(s,input={move:1})=>{
  assert(s.grounded||s.coyote>0,`takeoff while airborne, x=${s.x} y=${s.feet}`);
  tick(s,1,{...input,jump:true});assert(!s.grounded);land(s,input);
};
const at=(i,x)=>MOUNTAIN_SECTIONS[i].start+x;
const level=i=>MOUNTAIN_SECTIONS[i].y;
const sample=(i,x,extra={})=>Object.assign(createMountainState(),{x:at(i,x),feet:level(i),checkpoint:i,...extra});
const lethal=sample(4,736,{energy:1});
Object.assign(lethal.enemies[0],{mode:'charge',timer:1,x:lethal.x,y:lethal.feet});
tick(lethal,1);
assert.equal(lethal.deaths,1,'energy depletion increments the life-charge counter');
assert.equal(lethal.energy,100,'the local refuge is prepared for the remaining-life retry');
const nonLethal=sample(4,736,{energy:100});
Object.assign(nonLethal.enemies[0],{mode:'charge',timer:1,x:nonLethal.x,y:nonLethal.feet});
tick(nonLethal,1);
assert.equal(nonLethal.deaths,0,'ordinary damage does not spend a life');
assert.equal(nonLethal.energy,76);
const fall=sample(0,790,{feet:1925,vy:350,energy:55});
tick(fall,1);
assert.equal(fall.falls,1);
assert.equal(fall.deaths,0,'a nonlethal fall can return to the local refuge without spending a life');
assert(MOUNTAIN_COVERS.some(p=>p.x===MOUNTAIN_RECOVERY_HEART.x&&p.y===MOUNTAIN_RECOVERY_HEART.y),
  'the recovery heart is inside the safe shelter after the bear');
const stairs=(s,i)=>{
  for(const off of [1730,1874,2017]){to(s,at(i,off)-16);jump(s);}
  to(s,at(i+1,125));
};
const reachableAt=(point)=>MOUNTAIN_TERRAIN.some(p=>point.x>=p.x&&point.x<=p.x+p.w&&point.y===p.y);
// Grounded footholds for the five revised danger sections. Verify against the
// actual integration physics, not a second approximation of the jump arc.
function ridge(s,i,edges){
  for(const [takeoff,landing] of edges){
    const edge=at(i,takeoff), center=at(i,landing);
    to(s,edge-19,{down:false});
    assert(s.grounded,`grounded at the lip of ${i}:${takeoff}`);
    tick(s,1,{move:1,jump:true});
    until(s,()=>s.grounded,p=>({move:p.x<center?1:0}),150);
    assert(s.x>edge,`jump crossed the lip of ${i}:${takeoff} (x=${s.x-at(i,0)}, feet=${s.feet-at(i,0)})`);
  }
}


assert.deepEqual(MOUNTAIN_SECTIONS.map(s=>s.id),[
  'forest','wind','log','rope','bear','thin-ice','penguins',
  'chute','icicles','bridge','gallery','avalanche','bear-escape','floes'
]);
assert.deepEqual(MOUNTAIN_SECTIONS.map(s=>s.side),Array(7).fill('up').concat(Array(7).fill('down')));
assert(MOUNTAIN_SECTIONS.every((s,i)=>s.end-s.start>=2*MOUNTAIN_CAMERA_WIDTH&&s.start===(MOUNTAIN_SECTIONS[i-1]?.end??0)));
assert.equal(MOUNTAIN_SECTIONS.at(-1).end,MOUNTAIN_WIDTH);
assert(MOUNTAIN_SECTIONS.slice(0,7).every((s,i)=>i===0||s.y<MOUNTAIN_SECTIONS[i-1].y));
assert(MOUNTAIN_SECTIONS.slice(7).every((s,i)=>i===0||s.y>MOUNTAIN_SECTIONS[i+6].y));
assert(MOUNTAIN_CHECKPOINTS.every(reachableAt));
assert(ROD_PARTS.every(reachableAt));
assert(MOUNTAIN_BONUS_COINS.every(reachableAt));

assert.equal(mountainGustMode(3.43,0),'warning');
assert.equal(mountainGustMode(4.5,0),'gust');
assert.equal(mountainGustMode(6.6,0),'calm');
const uncovered=sample(1,556,{clock:4.22,surface:'ice'});
const braced=structuredClone(uncovered);
const covered={...structuredClone(uncovered),x:MOUNTAIN_COVERS[0].x};
assert(mountainWind(covered).sheltered);
tick(uncovered,20);tick(braced,20,{down:true});tick(covered,20);
assert(uncovered.x<at(1,538));
assert.equal(braced.x,at(1,556));
assert.equal(covered.x,MOUNTAIN_COVERS[0].x);
const plain=sample(0,300,{vx:220});
const ice=sample(0,600,{surface:'ice',vx:220});
tick(plain,12);tick(ice,12);assert(ice.vx>plain.vx*2);

const blocked=sample(6,2040);
tick(blocked,90,{move:1,jump:true});assert(blocked.x<=MOUNTAIN_GATE.x-12.9&&!blocked.completed);
const cliff=sample(2,909,{vx:235});
tick(cliff,1,{move:1,jump:true});until(cliff,()=>cliff.falls>0,{move:1},160);
assert(!cliff.bridges.some(Boolean));

const ladder=MOUNTAIN_CLIMBS[0];
const worn=sample(3,1041);
tick(worn,34,{up:true});const height=worn.feet;tick(worn,24);
assert(worn.feet>height+10&&worn.climb===0);
until(worn,()=>worn.grounded,{up:true});
assert.equal(worn.feet,ladder.top);

const fragile=MOUNTAIN_HAZARDS.find(h=>h.kind==='thin-ice');
const cracking=sample(5,fragile.x-at(5,0)+30);
tick(cracking,2);assert.equal(mountainHazardView(cracking,fragile).phase,'warning');
tick(cracking,65);assert.equal(mountainHazardView(cracking,fragile).phase,'gone');
until(cracking,()=>cracking.falls>0,{},150);
assert.equal(cracking.x,MOUNTAIN_CHECKPOINTS[5].x);
const warningPhases=(kind,section,warnTime,activeTime,endTime)=>{
  const h=MOUNTAIN_HAZARDS.find(h=>h.kind===kind);
  for(const [clock,phase] of [[warnTime,'warning'],[activeTime,'active'],[endTime,'gone']])
    assert.equal(mountainHazardView(sample(section,90,{clock:clock-h.offset}),h).phase,phase);
};
warningPhases('icicle',8,.2,1.3,2);
warningPhases('avalanche',11,.2,2,4.7);
const bear=sample(4,728);
tick(bear,65);assert(bear.energy<100);
const balls=MOUNTAIN_HAZARDS.filter(h=>h.kind==='snowball');
assert.equal(balls.length,2);
assert.deepEqual(balls.map(ball=>ball.direction),[-1,1]);
for(const ball of balls){
  const before=sample(6,250,{clock:ball.offset+.3,snowballStart:0});
  assert.equal(mountainHazardView(before,ball).phase,'warning');
  const speed=325, travel=ball.w/speed;
  const firstView=mountainHazardView({...before,clock:ball.offset+.96+.001},ball);
  const lastView=mountainHazardView({...before,clock:ball.offset+.96+travel-.001},ball);
  assert.equal(firstView.phase,'active');assert.equal(lastView.phase,'active');
  assert(Math.abs(firstView.x-lastView.x)>1.65*MOUNTAIN_CAMERA_WIDTH);
  assert(Math.abs(lastView.x-(ball.x+ball.direction*ball.w))<1);
  assert.equal(mountainHazardView({...before,clock:ball.offset+.96+travel+.05},ball).phase,'gone');
}
const ball=balls[0], hitX=at(6,552);
const aimed=sample(6,552,{snowballStart:0,clock:.96+(ball.x-hitX-88)/325});
const onFloor=structuredClone(aimed), jumper=structuredClone(aimed);
tick(onFloor,29);tick(jumper,29,{jump:true});
assert.equal(onFloor.energy,86);
assert.equal(mountainHazardView(onFloor,ball).phase,'gone'); // Crumbles on contact.
assert.equal(jumper.energy,100);
assert.equal(mountainHazardView(jumper,ball).phase,'active'); // Keeps flying after a dodge.
assert.equal(mountainHazardView({...onFloor,clock:8.5},ball).phase,'warning');
const shelterStart=sample(6,110);
tick(shelterStart,180);
assert.equal(shelterStart.snowballStart,undefined);
assert.equal(shelterStart.energy,100);
const hook=ROD_PARTS[2], patrol=bear.enemies[0];
assert(hook.x>patrol.lo+100&&hook.x<patrol.hi-100);
const aboveHook=sample(4,hook.x-at(4,0),{feet:hook.y-20,vy:-180,grounded:false,coyote:0});
tick(aboveHook,1);assert(!aboveHook.parts[2]);
const hookOnGround=sample(4,hook.x-at(4,0));
tick(hookOnGround,1);assert(hookOnGround.parts[2]);

// Running without jumping now falls on all five new routes, even with no
// damage or knockback; the risk cannot be bypassed by holding right.
for(const [i,position] of [[0,648],[1,834],[6,654],[8,548],[11,466],[12,943]]){
  const runner=sample(i,position,{invulnerable:30,vx:236});
  until(runner,()=>runner.falls>0,{move:1},240);
  assert(Math.abs(runner.x-MOUNTAIN_CHECKPOINTS[i].x)<1);
}
const highShelter=sample(11,711,{feet:level(11)-64,clock:1.955});
tick(highShelter,50);assert.equal(highShelter.energy,100);
assert.equal(highShelter.falls,0);
const ascent=createMountainState();
const measured=[];
function attained(s,i){
  assert(mountainSection(s.x)===MOUNTAIN_SECTIONS[i]);
  assert.equal(s.falls,0,`no fall by ${mountainSection(s.x).title}`);
  measured.push({id:mountainSection(s.x).id,energy:s.energy,checkpoint:s.checkpoint});
}
attained(ascent,0);
ridge(ascent,0,[[739,896]]);to(ascent,at(0,1045));jump(ascent);assert(ascent.parts[0]);stairs(ascent,0);attained(ascent,1);
// Brace through the gusts rather than requiring exact steering into a moving hazard.
until(ascent,()=>ascent.x>=at(1,861),s=>({move:1,down:mountainWind(s).mode==='gust'}),1800);
ridge(ascent,1,[[960,1108],[1146,1270],[1342,1468],[1537,1658]]);
stairs(ascent,1);attained(ascent,2);
to(ascent,at(2,377));jump(ascent);assert(ascent.parts[1]);
to(ascent,at(2,1530));assert(ascent.bridges[0]);stairs(ascent,2);attained(ascent,3);
to(ascent,ladder.x-11);
until(ascent,()=>ascent.x>=ladder.end&&ascent.grounded,{up:true});
to(ascent,at(3,1184));jump(ascent);
to(ascent,MOUNTAIN_CLIMBS[1].x-19);
until(ascent,()=>ascent.x>=MOUNTAIN_CLIMBS[1].end&&ascent.grounded,{up:true});
to(ascent,at(4,125));attained(ascent,4);
to(ascent,at(4,540));
until(ascent,()=>ascent.enemies[0].mode==='charge');
jump(ascent);
to(ascent,at(4,945));assert(ascent.parts[2]);
to(ascent,at(4,1128));jump(ascent);
to(ascent,at(4,1580));stairs(ascent,4);attained(ascent,5);
for(const off of [348,550,699,896,1039,1238,1401,1584]){
  to(ascent,at(5,off));jump(ascent);
}
stairs(ascent,5);attained(ascent,6);
ridge(ascent,6,[[746,861],[914,1024],[1082,1191],[1296,1421],[1477,1595],[1644,1780]]);
to(ascent,MOUNTAIN_IGLOO.x);
tick(ascent,1,{action:true});assert(ascent.rod&&!ascent.entry);
tick(ascent,1,{action:true});assert(ascent.entry);
assert.equal(ascent.falls,0);

const descent=createMountainState(ascent.energy,true,true);
assert(descent.x===MOUNTAIN_IGLOO.x&&descent.rod&&descent.energy===ascent.energy);
assert.equal(descent.checkpoint,7);assert.equal(descent.fragment,true);
to(descent,at(7,128));attained(descent,7);
to(descent,at(7,158));jump(descent);
to(descent,at(7,334));jump(descent);
to(descent,at(8,128));attained(descent,8);
ridge(descent,8,[[675,800],[862,996],[1077,1214],[1269,1423]]);
to(descent,at(9,128));attained(descent,9);
for(const off of [458,963,1101,1565]){to(descent,at(9,off));jump(descent);}
to(descent,at(10,125));attained(descent,10);
for(const off of [338,456,603,776,959]){to(descent,at(10,off));jump(descent);}
to(descent,at(11,125));attained(descent,11);
assert.equal(descent.coinPickups.length,MOUNTAIN_BONUS_COINS.length);
ridge(descent,11,[[585,713],[771,903],[970,1095],[1156,1287],[1357,1474],[1535,1670]]);
to(descent,at(12,125));attained(descent,12);
ridge(descent,12,[[1036,1151],[1222,1365],[1441,1587]]);
to(descent,at(13,125));attained(descent,13);
for(const off of [362,544,723,840,976,1149,1310,1423]){to(descent,at(13,off));jump(descent);}
to(descent,at(13,2000));
assert(descent.completed&&descent.checkpoint===MOUNTAIN_CHECKPOINTS.length-1);
assert.equal(descent.falls,0);

const retry=createMountainState(84,true,true);
Object.assign(retry,{feet:1990,grounded:false});tick(retry,2);
assert.equal(retry.x,MOUNTAIN_CHECKPOINTS[7].x);
assert.equal(retry.fragment,true);assert.equal(retry.rod,true);
assert.equal(retry.falls,1);
console.log('Frozen Mountains:', JSON.stringify(measured),'no falls, 3 gallery coins, rod, igloo gate and post-igloo checkpoint verified.');
