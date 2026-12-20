import type * as Phaser from 'phaser';

const seed = (x: number) => {
  const phase = Math.sin(x * 12.9898) * 43758.5453;
  return phase - Math.floor(phase);
};
const facet = (g: Phaser.GameObjects.Graphics, points: { x:number; y:number }[]) => {
  g.beginPath().moveTo(points[0].x,points[0].y);
  for(let i=1;i<points.length;i++)g.lineTo(points[i].x,points[i].y);
  g.closePath().fillPath();
};

/** The bright lip stays pinned to collision height even when the fragment moves. */
export function paintLooseIce(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, large: boolean, cracking: boolean): void {
  const h = large ? 26 : 20;
  const edge = [
    { x, y:y+3 }, { x:x+w*.12, y }, { x:x+w*.88, y },
    { x:x+w, y:y+3 }, { x:x+w-3, y:y+h*.62 },
    { x:x+w*.82, y:y+h*.88 }, { x:x+w*.60, y:y+h*.72 }, { x:x+w*.35, y:y+h },
    { x:x+w*.13, y:y+h*.80 }, { x:x+3, y:y+h*.6 }
  ];
  facet(g.fillGradientStyle(0xd0f5fb,0xb8e6f4,0x457993,0x366980,.97),edge);
  const mid = y+h*.45;
  for(let i=0;i<7;i++){
    const a=seed(i+w),b=seed(i+w*2),px=x+(i+.95)*w/8, span=w/8;
    g.fillStyle(i%2?0xa9dce7:0x5ca4bc,.28+a*.26).fillTriangle(px-span*.7,mid,px+span*.85,mid-3*a,px+span*.3,mid+4+b*(h*.29));
  }
  g.lineStyle(2,0xe5faff,.93).lineBetween(x+w*.12,y+1,x+w*.86,y+1);
  g.lineStyle(1,0xc0e7f2,.67).lineBetween(x+w*.08,y+4,x+w*.38,y+4);
  for(let i=0;i<4;i++){
    const a=seed(i*13+w), px=x+(i+1)*w/5;
    g.lineStyle(cracking?1.7:1,cracking?0x315b73:0xc2ecf6,cracking?.95:.61)
      .beginPath().moveTo(px,y+1).lineTo(px-4-a*5,y+5+a*3).lineTo(px+2+a*3,y+h*.63).strokePath();
    if(cracking)g.lineStyle(1,0xdefaff,.83).lineBetween(px-4-a*5,y+5+a*3,px-13,y+8+a*6);
  }
}

/** Weathered planks come in separate dark faces and snow-dusted tops. */
export function paintRopeBridge(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, warning: boolean): void {
  const n=Math.max(2,Math.ceil(w/29)), width=w/n;
  // Flat collision deck, with only the rear handrail sagging towards its centre.
  const railY=(u:number) => y-22+Math.sin(Math.PI*u)*8;
  g.lineStyle(4.5,0x483633,.95).lineBetween(x,y+12,x+w,y+12);
  for(let i=0;i<n;i++){
    const u=i/n, a=x+i*width+1, b=width-2, v=seed(i+x*.01);
    const top=0x9f7753, lit=0xc99c6b;
    g.fillGradientStyle(top,lit,0x4a362c,0x614738,.98).fillRoundedRect(a,y,b,14,2);
    g.lineStyle(1.45,0xf5f2e7,.75).lineBetween(a+1,y+1,a+b*(.55+v*.39),y+1);
    g.lineStyle(1,i%2?0xa8754a:0x6a4838,.66).lineBetween(a+4,y+6+v*3,a+b-3,y+8+v*2);
    g.fillStyle(0x302c30,.8).fillCircle(a+3,y+7,1.3).fillCircle(a+b-3,y+7,1.2);
    const near=railY(u), next=railY((i+1)/n);
    g.lineStyle(4.2,0x504033,.9).lineBetween(x+i*width,near,x+(i+1)*width,next);
    g.lineStyle(1.15,0xd1b389,.94).lineBetween(x+i*width,near-1,x+(i+1)*width,next-1);
    if(i%2===0)g.lineStyle(1.5,0xb59776,.9).lineBetween(a+2,near,a+3,y+10);
  }
  for(const p of [x-7,x+w+3]){
    g.fillGradientStyle(0xab8865,0x6a4f42,0x3e3739,0x3e3132).fillRoundedRect(p-4,y-44,10,57,3);
    g.fillStyle(0xdce9ee,.94).fillEllipse(p+1,y-43,12,4);
    g.lineStyle(2,0x9f805e).lineBetween(p-4,y-29,p+6,y-28).lineBetween(p-4,y-25,p+6,y-24);
  }
  if(warning)g.lineStyle(1,0xd8f5ff,.32).lineBetween(x,y-34,x+w,y-34);
}

export function paintRollingSnow(g: Phaser.GameObjects.Graphics, x: number, floor: number, radius: number,
  turn: number, direction: number, grounded: boolean): void {
  const y=floor-radius;
  if(grounded){
    g.fillStyle(0x294861,.34).fillEllipse(x,floor+1,radius*2.7,8);
    for(let i=1;i<=7;i++){
      const drift=(i*8+turn*27)%60, dz=seed(i*11)*11;
      g.fillStyle(0xe8f7fb,(1-drift/65)*.62).fillCircle(x-direction*drift,floor-dz-2,1.1+seed(i*6)*2.5);
    }
  }
  g.fillStyle(0x81b3c9,.97).fillCircle(x,y,radius);
  g.fillStyle(0xc9e7ee).fillCircle(x-radius*.10,y-radius*.14,radius*.92);
  g.fillStyle(0xeaf6f8).fillCircle(x-radius*.19,y-radius*.26,radius*.75);
  g.fillStyle(0xfafdfb,.8).fillEllipse(x-radius*.24,y-radius*.42,radius*.99,radius*.49);
  for(let i=0;i<17;i++){
    const a=turn*35+i*2.4,r=Math.sqrt(seed(i+9))*radius*.81;
    const h=seed(i*56);
    g.fillStyle(i%3?0x9fc8d7:0xf8fdff,.45+h*.30)
      .fillCircle(x+Math.cos(a)*r,y+Math.sin(a)*r,1.1+h*1.7);
  }
  g.lineStyle(1,0xf1fcff,.65).beginPath().arc(x,y,radius*.96,Math.PI,Math.PI*1.76,false).strokePath();
}

export function paintIcicle(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number): void {
  const tip=y+32;
  facet(g.fillGradientStyle(0xbde5f2,0xe8f6f7,0x80b9d1,0xafdeeb,.98),[
    {x:x-w*.28,y:y+2},{x:x-w*.06,y},{x:x+w*.31,y:y+2},{x:x+w*.10,y:y+19},{x:x+2,y:tip},{x:x-w*.12,y:y+17}
  ]);
  g.fillStyle(0x69a4be,.79).fillTriangle(x+w*.11,y+2,x+w*.31,y+2,x+2,tip);
  g.fillStyle(0xeafcff,.85).fillTriangle(x-w*.17,y+2,x+w*.02,y+3,x+2,tip-1);
  g.lineStyle(1.25,0xffffff,.82).lineBetween(x-w*.19,y+3,x-3,y+22);
}

export function paintMountainCairn(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
  const px=x-20;
  g.fillStyle(0x142536,.42).fillEllipse(px,y,35,9);
  for(const [w,h,dy,dx] of [[29,10,0,0],[22,9,-7,1],[16,8,-14,-2],[11,7,-20,0]]){
    g.fillGradientStyle(0x829eaa,0x627c8d,0x435769,0x35485d).fillRoundedRect(px-w/2+dx,y+dy-h,w,h,4);
    g.fillStyle(0xe5f1f3,.91).fillEllipse(px+dx,y+dy-h+2,w*.82,3.8);
  }
  g.fillStyle(0x69b6c8,.35).fillCircle(px,y-22,5);
  g.fillStyle(0xebffff,.94).fillCircle(px-1,y-23,1.5);
}
