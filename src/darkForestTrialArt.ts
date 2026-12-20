import type * as Phaser from 'phaser';

type Context=CanvasRenderingContext2D;
const TAU=Math.PI*2;
const oval=(c:Context,x:number,y:number,rx:number,ry:number,fill:string|CanvasGradient):void=>{
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();
};
const angular=(c:Context,pts:number[][],fill:string|CanvasGradient,stroke?:string,width=2):void=>{
  c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=fill;c.fill();
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
};
const linear=(c:Context,x:number,y:number,x2:number,y2:number,stops:[number,string][]):CanvasGradient=>{
  const g=c.createLinearGradient(x,y,x2,y2);for(const [n,col] of stops)g.addColorStop(n,col);return g;
};
const glimmer=(c:Context,x:number,y:number,r:number,col:string):void=>{
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'#00000000');oval(c,x,y,r,r,g);
};
const seeded=(initial:number)=>{let n=initial;return ()=>((n=(Math.imul(n,1664525)+1013904223)|0)>>>0)/4294967296;};

export function forestTrialBackdrop(scene:Phaser.Scene,key:string,flavor:number):void{
  if(scene.textures.exists(key))return;
  const tex=scene.textures.createCanvas(key,1280,720);
  if(!tex)return;
  const c=tex.getContext(),r=seeded(91+flavor*39);
  const pools=['#a45d27bd','#6c855ba0','#4b799cab','#866285b8'];
  const rim=['#72523c','#4f6454','#495867','#665365'];
  c.fillStyle=linear(c,0,0,1280,720,[[0,'#1c201f'],[.46,'#382b29'],[1,'#111724']]);c.fillRect(0,0,1280,720);
  glimmer(c,634,401,530,pools[flavor]);
  for(let i=0;i<320;i++){
    const x=r()*1280,y=r()*730,rad=12+r()*68;
    const edge=(Math.abs(x-640)/640)**2+((y-374)/464)**2;
    if(edge<.65&&r()<.86)continue;
    const shape=Array.from({length:6},(_,j)=>{
      const a=TAU*(j/6)+.14*r();return [x+rad*Math.cos(a)*(.65+.45*r()),y+rad*.66*Math.sin(a)*(.65+.45*r())];
    });
    angular(c,shape,linear(c,x-rad,y-rad,x+rad,y+rad,[[0,rim[flavor]],[.44,'#293030'],[1,'#10151d']]),'#171a20',2);
    c.strokeStyle='#e2d6ae2b';c.lineWidth=2;c.beginPath();c.moveTo(...shape[3] as [number,number]);c.lineTo(...shape[4] as [number,number]);c.lineTo(...shape[5] as [number,number]);c.stroke();
  }
  for(const [x,y] of [[74,259],[1207,254],[223,541],[1056,521]]) {
    glimmer(c,x,y,138,pools[flavor]);
    const n=7+Math.round(r()*8);
    for(let i=0;i<n;i++){
      const a=r()*TAU,d=9+r()*48,xx=x+Math.sin(a)*d,yy=y+Math.cos(a)*d;
      oval(c,xx,yy,1+r()*2,1.3+r()*1.7,i%2?'#f7d691aa':'#ccb66d7b');
    }
  }
  for(let i=0;i<8000;i++){
    const x=r()*1280,y=r()*720;
    oval(c,x,y,.3+r()*2,.2+r()*1.3,i%2?'#fff5cd13':'#080f1647');
  }
  const shade=c.createRadialGradient(640,362,105,640,362,760);
  shade.addColorStop(0,'#02040a00');shade.addColorStop(.63,'#02040a45');shade.addColorStop(1,'#02040aec');
  c.fillStyle=shade;c.fillRect(0,0,1280,720);
  tex.refresh();
}

export function forestTrialPot(scene:Phaser.Scene):string{
  const key='ark-forest-trial-pot';
  if(scene.textures.exists(key))return key;
  const tex=scene.textures.createCanvas(key,220,246);
  if(!tex)return key;
  const c=tex.getContext(),r=seeded(108);
  oval(c,109,225,98,14,'#03050896');
  const body=()=>{
    c.beginPath();c.moveTo(54,44);c.bezierCurveTo(55,74,25,89,20,131);c.bezierCurveTo(6,178,34,209,59,223);
    c.bezierCurveTo(80,235,142,235,163,223);c.bezierCurveTo(198,199,210,165,197,126);
    c.bezierCurveTo(185,88,158,73,163,44);c.closePath();
  };
  c.save();body();c.clip();
  c.fillStyle=linear(c,18,30,203,177,[[0,'#3e2525'],[.27,'#a4624d'],[.46,'#d7a375'],[.68,'#854b35'],[1,'#392325']]);c.fillRect(0,0,220,245);
  for(let i=0;i<1600;i++){
    const x=r()*220,y=r()*245;oval(c,x,y,.4+r()*2,.3+r()*1.2,i%2?'#f1bc8c2f':'#2b1d2775');
  }
  for(let i=0;i<4;i++){const y=104+i*30;c.strokeStyle=i%2?'#553422b5':'#e0ad7b93';c.lineWidth=i%2?7:4;c.beginPath();c.ellipse(111,y,110,16,0,0,Math.PI);c.stroke();}
  for(let i=-1;i<6;i++)angular(c,[[36+i*35,139],[48+i*35,128],[60+i*35,140],[49+i*35,152]],'#613e38','#f5bd8b90',2);
  c.restore();
  body();c.strokeStyle='#33222a';c.lineWidth=4;c.stroke();
  oval(c,110,41,71,20,'#3e2a2a');oval(c,110,34,69,18,'#d59367');oval(c,110,34,56,12,'#442738');
  oval(c,109,38,51,7,'#291e2b');c.strokeStyle='#f8c491';c.lineWidth=2;c.beginPath();c.ellipse(108,34,64,15,0,1.1,3.8);c.stroke();
  tex.refresh();return key;
}

export function forestTrialGoblin(scene:Phaser.Scene):string{
  const key='ark-forest-trial-duende';
  if(scene.textures.exists(key))return key;
  const tex=scene.textures.createCanvas(key,160,181);
  if(!tex)return key;
  const c=tex.getContext();
  oval(c,82,168,53,10,'#05071391');
  angular(c,[[54,117],[107,116],[126,156],[86,169],[34,156]],linear(c,41,125,125,164,[[0,'#6f663e'],[1,'#303a32']]),'#212318',4);
  angular(c,[[55,87],[15,64],[24,96],[53,106]],'#bd9b5b','#594537',4);
  angular(c,[[105,86],[145,59],[136,96],[109,107]],'#bd9b5b','#594537',4);
  oval(c,80,91,36,41,linear(c,49,53,106,119,[[0,'#e3bf77'],[1,'#af8051']]));
  oval(c,64,88,5,7,'#23201a');oval(c,97,88,5,7,'#23201a');
  oval(c,67,86,1.4,1.7,'#fff2b3');oval(c,99,86,1.4,1.7,'#fff2b3');
  oval(c,81,101,9,5,'#8e6242');c.strokeStyle='#694c3e';c.lineWidth=3;c.beginPath();c.arc(81,100,16,Math.PI*.21,Math.PI*.83);c.stroke();
  angular(c,[[40,75],[50,41],[75,10],[100,39],[120,73],[80,69]],linear(c,39,39,120,67,[[0,'#8d8a53'],[1,'#394335']]),'#2b322a',4);
  c.strokeStyle='#c2b774';c.lineWidth=5;c.beginPath();c.moveTo(41,73);c.quadraticCurveTo(72,52,119,73);c.stroke();
  oval(c,59,149,10,7,'#cb9c60');oval(c,106,150,10,7,'#cb9c60');
  tex.refresh();return key;
}
