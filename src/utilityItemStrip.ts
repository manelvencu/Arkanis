import type * as Phaser from 'phaser';
import {
  UTILITY_ART, UTILITY_HUD_CAPACITY, utilityTexture, visibleUtilityItems, type UtilityItem, type UtilityItems
} from './utilityHudItems';

export function preloadUtilityIcons(scene: Phaser.Scene): void {
  for (const id of Object.keys(UTILITY_ART) as UtilityItem[]) {
    const [path] = UTILITY_ART[id], key = utilityTexture(id);
    if (scene.textures.exists(key)) continue;
    if (path.endsWith('.svg')) scene.load.svg(key, path);
    else scene.load.image(key, path);
  }
}

export function createUtilityItemStrip(scene: Phaser.Scene, right: number) {
  const y = 86, gap = 62;
  const group = scene.add.container(0, y).setScrollFactor(0).setDepth(1010).setName('utility-items-hud').setVisible(false);
  const plate = scene.add.graphics();
  group.add(plate);
  const slots = Array.from({length:UTILITY_HUD_CAPACITY}, () => {
    const icon = scene.add.image(0, 0, utilityTexture('carpet'));
    const quantity = scene.add.text(0, 17, '', {
      fontFamily:'Arial',fontSize:'21px',fontStyle:'bold',color:'#fff4c4',
      backgroundColor:'#4b351d',stroke:'#24170f',strokeThickness:2,padding:{x:4,y:2}
    }).setOrigin(1,.5);
    group.add([icon,quantity]);
    return {icon,quantity,id:undefined as UtilityItem|undefined};
  });
  let signature = '';
  let leftEdge=right;
  function render(items: UtilityItems): void {
    const shown = visibleUtilityItems(items).slice(0, slots.length);
    const next = shown.map(x=>x.id+':'+x.count).join('|');
    if (signature === next) return;
    signature=next;
    leftEdge=right-shown.length*gap;
    group.setVisible(shown.length>0);
    plate.clear();
    if (shown.length) {
      const left = leftEdge;
      plate.fillStyle(0x2d2117,.9).fillRoundedRect(left,-28,shown.length*gap+10,56,11);
      plate.lineStyle(2,0x725229,.95).strokeRoundedRect(left,-28,shown.length*gap+10,56,11);
      for(let i=1;i<shown.length;i++)plate.lineStyle(1,0xc4a96a,.25).lineBetween(left+i*gap+5,-20,left+i*gap+5,20);
    }
    slots.forEach((slot,i) => {
      const entry = shown[i];
      slot.id=entry?.id;
      slot.icon.setVisible(!!entry);
      slot.quantity.setVisible(!!entry?.label);
      if(!entry) return;
      const x=right-(shown.length-i-.5)*gap+5;
      const icon=slot.icon.setTexture(utilityTexture(entry.id)).setPosition(x,-1)
        .setName('Objeto: '+UTILITY_ART[entry.id][1]);
      const size= entry.label ? 38 : 43;
      const factor=size/Math.max(icon.width,icon.height);
      icon.setDisplaySize(icon.width*factor,icon.height*factor);
      slot.quantity.setText(entry.label).setX(x+29);
    });
  }
  function pointFor(id: UtilityItem): {x:number;y:number}|undefined {
    const icon=slots.find(slot=>slot.id===id)?.icon;
    return icon?{x:icon.x,y:y+icon.y}:undefined;
  }
  function pulse(id: UtilityItem): void {
    const icon=slots.find(slot=>slot.id===id)?.icon;
    if(!icon)return;
    const sx=icon.scaleX,sy=icon.scaleY;
    if(scene.tweens.isTweening(icon))return;
    scene.tweens.add({targets:icon,scaleX:sx*1.23,scaleY:sy*1.23,duration:105,yoyo:true,ease:'Sine.easeInOut'});
  }
  return {group,render,pointFor,pulse,leftEdge:()=>leftEdge};
}
