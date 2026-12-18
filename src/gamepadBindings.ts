/** Physical controller bindings, independent of browser/vendor button numbering. */
export const PAD_COMMANDS = ['up','down','left','right','action','jump','sail','map','jewel','back'] as const;
export type PadCommand = typeof PAD_COMMANDS[number];
export type PadBinding = {kind:'button';index:number} | {kind:'axis';index:number;rest:number;value:number};
export type PadProfile = Partial<Record<PadCommand,PadBinding>>;
export type PadSnapshot = {buttons:readonly {pressed:boolean;value:number}[];axes:readonly number[]};
const button=(index:number):PadBinding=>({kind:'button',index});
/** W3C standard layout is positional, not letter-based. SNES B is bottom, A right. */
export const standardSnesProfile:PadProfile = {
  up:button(12),down:button(13),left:button(14),right:button(15),
  action:button(1),jump:button(0),sail:button(3),map:button(2),jewel:button(9),back:button(8)
};
export function bindingActive(pad:PadSnapshot,binding:PadBinding):boolean {
  if(binding.kind==='button') {
    const b=pad.buttons[binding.index];
    return !!b&&(b.pressed||b.value>=.6);
  }
  const value=pad.axes[binding.index];
  if(!Number.isFinite(value))return false;
  // Ordinary axes are centered around zero; hats often rest outside [-1,1].
  if(Math.abs(binding.rest)<.35 && Math.abs(binding.value-binding.rest)>.55)
    return (value-binding.rest)*Math.sign(binding.value-binding.rest)>.5;
  return Math.abs(value-binding.value)<.16&&Math.abs(value-binding.rest)>.2;
}
export function readPad(pad:PadSnapshot,profile:PadProfile,standard=false):Set<PadCommand>{
  const active=new Set<PadCommand>();
  for(const name of PAD_COMMANDS){
    const binding=profile[name];
    if(binding&&bindingActive(pad,binding))active.add(name);
  }
  // Generic USB POV hats can expose a single axis with eight discrete values
  // (four calibrated cardinals and diagonal midpoints). Handle the usual
  // normalized [-1,1] hat with sentinel outside the range, without guessing
  // on arbitrary axes. Each adjacent midpoint enables both directions.
  const directions=['up','right','down','left'] as const;
  const hat=directions.map(d=>profile[d]);
  if(hat.every((b):b is Extract<PadBinding,{kind:'axis'}>=>b?.kind==='axis') &&
     hat.every(b=>b.index===hat[0].index&&Math.abs(b.rest)>1.05)){
    const period=16/7;
    const distance=(a:number,b:number)=>Math.min(Math.abs(a-b),Math.abs(Math.abs(a-b)-period));
    const steps=hat.map((b,i)=>distance(b.value,hat[(i+1)%4].value));
    if(steps.every(d=>Math.abs(d-4/7)<.12)){
      directions.forEach(d=>active.delete(d));
      const axis=pad.axes[hat[0].index];
      if(Number.isFinite(axis)&&Math.abs(axis)<=1.05)
        for(let i=0;i<4;i++)if(distance(axis,hat[i].value)<.34)active.add(directions[i]);
    }
  }
  // Also allow the left stick for standard controllers.
  if(standard){
    if(pad.axes[0]<-.5)active.add('left');
    if(pad.axes[0]>.5)active.add('right');
    if(pad.axes[1]<-.5)active.add('up');
    if(pad.axes[1]>.5)active.add('down');
  }
  return active;
}
export function detectBinding(pad:PadSnapshot,neutral:PadSnapshot):PadBinding|undefined{
  const pressed=pad.buttons.findIndex((b,i)=>(b.pressed||b.value>=.6)&&!(neutral.buttons[i]?.pressed||neutral.buttons[i]?.value>=.6));
  if(pressed>=0)return button(pressed);
  let index=-1,change=.45;
  for(let i=0;i<pad.axes.length;i++){
    const d=Math.abs(pad.axes[i]-neutral.axes[i]);
    if(d>change){change=d;index=i;}
  }
  return index<0?undefined:{kind:'axis',index,rest:neutral.axes[index],value:pad.axes[index]};
}
export function sameBinding(a:PadBinding,b:PadBinding):boolean{
  return a.kind===b.kind&&a.index===b.index&&(a.kind==='button'||(b.kind==='axis'&&Math.abs(a.value-b.value)<.2));
}
export function copyPad(pad:PadSnapshot):PadSnapshot{
  return {buttons:Array.from(pad.buttons,b=>({pressed:b.pressed,value:b.value})),axes:Array.from(pad.axes)};
}
export function padIsNeutral(pad:PadSnapshot,neutral:PadSnapshot):boolean{
  return !pad.buttons.some(b=>b.pressed||b.value>=.6)&&pad.axes.every((v,i)=>Math.abs(v-neutral.axes[i])<.3);
}
export function validProfile(value:unknown):value is PadProfile{
  if(!value||typeof value!=='object')return false;
  const p=value as PadProfile;
  return PAD_COMMANDS.every((name,i)=>{
    const b=p[name];
    if(!b)return i>=8;
    return Number.isInteger(b.index)&&b.index>=0&&b.index<128&&
      (b.kind==='button'||(b.kind==='axis'&&Number.isFinite(b.rest)&&Number.isFinite(b.value)&&Math.abs(b.rest-b.value)>.2));
  });
}
