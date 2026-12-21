/** Deterministic swimming shared by the scene and the browser-free route tests. */
export type RiverPoint = { x: number; y: number };
export type RiverGround = 'water' | 'shallow' | 'rock' | 'bank' | 'blocked';
export type RiverBank = RiverPoint & { id: string; rx: number; ry: number; water: RiverPoint };
export type RiverSwimTerrain = {
  width: number;
  height: number;
  view: number;
  finishY: number;
  banks: readonly RiverBank[];
  groundAt(x: number, y: number): RiverGround;
  currentAt(x: number, y: number): RiverPoint;
  rapids: readonly { from: number; to: number }[];
};
export type RiverSwimState = RiverPoint & {
  viewTop: number;
  heading: number;
  clock: number;
  drift: number;
  hit: 'rock' | 'lag' | undefined;
  landed: RiverBank | undefined;
  finished: boolean;
};
export const RIVER_NORMAL_PACE = 92;
export const RIVER_RAPID_PACE = RIVER_NORMAL_PACE * 2;
export const CROCODILE_WAKE_MS = 850;
export const CROCODILE_CROSS_WAKE_MS = 1050;
export const CROCODILE_ATTACK_MS = 920;
export const CROCODILE_RECOVERY_MS = 1750;
const clampN = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi,n));
export const riverDistance = (a: RiverPoint, b: RiverPoint) => Math.hypot(a.x-b.x,a.y-b.y);

const ease = (n:number) => {
  const x = clampN(n, 0, 1);
  return x*x*(3-2*x);
};

/** Slow first bend; white-water intervals roll up to exactly 2× cruise pace. */
export function riverRapidsStrength(y:number,rapids:RiverSwimTerrain['rapids']):number {
  return Math.max(0,...rapids.map(r=>Math.min(ease((y-r.from)/116), ease((r.to-y)/116))));
}

export function riverPace(y:number,terrain:Pick<RiverSwimTerrain,'rapids'|'finishY'>):number {
  const warming=.66+.34*ease((y-235)/380);
  const cataract=ease((y-(terrain.finishY-205))/152);
  return Math.max(RIVER_NORMAL_PACE*warming*(1+riverRapidsStrength(y,terrain.rapids)),RIVER_RAPID_PACE*cataract);
}

export function riverHeadingRow(heading:number):number {
  return ((Math.round((heading + Math.PI/2) / (Math.PI/4)) % 8) + 8) % 8;
}

export function newRiverSwim(p:RiverPoint,top=0):RiverSwimState {
  return {x:p.x,y:p.y,viewTop:top,heading:Math.PI/2,clock:0,drift:0,hit:undefined,landed:undefined,finished:false};
}

/** Local life restarts at the last dry shelter, not in the live hitbox of a hazard. */
export function retryRiverSwim(spawn:RiverPoint,terrain:RiverSwimTerrain,lastDocked?:RiverBank):RiverSwimState {
  if(!lastDocked)return newRiverSwim(spawn);
  const state=newRiverSwim(lastDocked,clampN(lastDocked.y-terrain.view*.5,0,terrain.height-terrain.view));
  state.landed=lastDocked;
  state.heading=lastDocked.water.x>lastDocked.x?0:Math.PI;
  return state;
}

const bankAt = (t:RiverSwimTerrain,p:RiverPoint) => t.banks.find(b=>((p.x-b.x)/b.rx)**2+((p.y-b.y)/b.ry)**2<=1.02);
const wet = (g:RiverGround) => g==='water'||g==='shallow';

export function enterRiverBank(s:RiverSwimState, terrain:RiverSwimTerrain):boolean {
  if(s.finished||s.landed)return false;
  const bank=terrain.banks.find(b=>riverDistance(b.water,s)<93);
  if(!bank)return false;
  const shoreX=bank.x+(bank.water.x>bank.x?1:-1)*bank.rx*.55;
  const y=clampN(s.y,bank.y-bank.ry*.58,bank.y+bank.ry*.58);
  const landing=terrain.groundAt(shoreX,y)==='bank'?{x:shoreX,y}:{x:bank.x,y:bank.y};
  s.x=landing.x;s.y=landing.y;s.drift=0;s.landed=bank;
  return true;
}

export function leaveRiverBank(s:RiverSwimState,terrain:RiverSwimTerrain):boolean {
  const bank=s.landed;
  if(!bank||riverDistance(s,bank.water)>154)return false;
  const sign=bank.water.x>bank.x?1:-1;
  for(const dy of [0,20,-20,42,-42])for(const dx of [0,14,30,55,80,113]){
    const x=bank.water.x+dx*sign,y=bank.water.y+dy;
    if(!wet(terrain.groundAt(x,y)))continue;
    s.x=x;s.y=y;s.landed=undefined;s.drift=0;
    s.heading=sign>0?0:Math.PI;
    return true;
  }
  return false;
}

export function walkRiverBank(s:RiverSwimState,terrain:RiverSwimTerrain,dx:number,dy:number,dt:number):void {
  const bank=s.landed;
  if(!bank)return;
  const viewTop=s.viewTop, n=Math.max(1,Math.hypot(dx,dy));
  const moveX=dx/n*155*dt,moveY=dy/n*155*dt;
  const x=s.x+moveX,y=s.y+moveY;
  if(dx||dy)s.heading=Math.atan2(dy,dx);
  if(terrain.groundAt(x,s.y)==='bank'&&bankAt(terrain,{x,y:s.y})?.id===bank.id)s.x=x;
  else if(Math.abs(dx)>.35&&Math.sign(dx)===Math.sign(bank.water.x-bank.x)&&
    riverDistance(s,bank.water)<104&&wet(terrain.groundAt(x,s.y))){
    leaveRiverBank(s,terrain);
    return;
  }
  if(y>=viewTop+78&&y<=viewTop+terrain.view-46&&terrain.groundAt(s.x,y)==='bank'&&bankAt(terrain,{x:s.x,y})?.id===bank.id)s.y=y;
}

export function stepRiverSwim(s:RiverSwimState,t:RiverSwimTerrain,dx:number,dy:number,seconds:number):void {
  if(s.finished)return;
  s.hit=undefined;
  const dt=clampN(seconds,0,.052);
  if(!dt)return;
  if(s.landed){walkRiverBank(s,t,dx,dy,dt);return;}
  s.clock+=dt;
  const pace=riverPace(s.y,t), flow=t.currentAt(s.x,s.y);
  const ahead=s.y-(s.viewTop+t.view*.55);
  const downControl=dy>0?dy*88*(1-clampN(ahead/120,0,.90)):dy*70;
  const cataract=ease((s.y-(t.finishY-175))/135);
  const vx=dx*169+flow.x;
  // The flow y biases a well-defined baseline; only the rapids double it.
  const neutralFlow=riverRapidsStrength(s.y,t.rapids)>.5?152:43;
  const vy=pace+(flow.y-neutralFlow)*.11+downControl*(1-cataract*.89)-clampN(ahead-55,0,85);
  if(Math.abs(dx)>.08||Math.abs(dy)>.08)s.heading=Math.atan2(dy,dx);
  else s.heading=Math.atan2(Math.max(28,vy),vx*.65);
  const x=clampN(s.x+vx*dt,18,t.width-18),y=clampN(s.y+Math.max(-20,vy)*dt,20,t.height-14);
  const target=t.groundAt(x,y);
  if(target==='bank'){
    const bank=bankAt(t,{x,y});
    if(bank){
      s.x=x;s.y=y;s.landed=bank;s.drift=0;
      // Let the landing finish before freezing the camera; keep the shelter actionable.
      s.viewTop=clampN(Math.min(s.viewTop, bank.y-158),0,t.height-t.view);
      return;
    }
  }
  if(wet(target)){s.x=x;s.y=y;}
  else {
    if(target==='rock')s.hit='rock';
    const side=t.groundAt(x,s.y),forward=t.groundAt(s.x,y);
    if(wet(side))s.x=x;
    if(wet(forward))s.y=y;
    else if(target==='rock'){
      for(const sign of [x<s.x?-1:1, x<s.x?1:-1]){
        const test=s.x+sign*(3+139*dt);
        if(wet(t.groundAt(test,s.y))){s.x=test;break;}
      }
    }
  }
  s.viewTop=clampN(s.viewTop+riverPace(s.viewTop+t.view*.48,t)*dt,0,t.height-t.view);
  if(s.y>=t.finishY){s.finished=true;s.hit=undefined;return;}
  if(s.y<s.viewTop+48){
    s.drift+=dt;
    if(s.drift>1.10){
      const rescueY=s.viewTop+90;
      for(const off of [0,35,-35,96,-96,164,-164,233,-233,301,-301,365,-365]){
        const rescueX=clampN(s.x+off,20,t.width-20);
        if(wet(t.groundAt(rescueX,rescueY))){s.x=rescueX;s.y=rescueY;s.hit='lag';s.drift=0;break;}
      }
    }
  }else s.drift=Math.max(0,s.drift-dt*3);
}

export function riverChallengePads(bank:RiverBank):RiverPoint[] {
  const side=Math.sign(bank.x-bank.water.x) || 1;
  return [
    {x:bank.x+side*bank.rx*.20,y:bank.y-bank.ry*.55},
    {x:bank.x+side*bank.rx*.46,y:bank.y+bank.ry*.02},
    {x:bank.x+side*bank.rx*.15,y:bank.y+bank.ry*.56}
  ];
}
