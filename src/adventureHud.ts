import type * as Phaser from 'phaser';
import { bindCoinCounter, preloadCoinIcon } from './coinWalletHud';
import { createAdventureLivesBadge, preloadAdventureHeart } from './adventureLifeArt';
import { createUtilityItemStrip, preloadUtilityIcons } from './utilityItemStrip';
import type { UtilityItems } from './utilityHudItems';
import { createAdventureMenuButton } from './adventurePause';

export function preloadAdventureHeader(scene:Phaser.Scene):void {
  if(!scene.textures.exists('playable-hudFrame'))scene.load.image('playable-hudFrame','./assets/environment/hud-frame.png');
  preloadCoinIcon(scene);
  preloadAdventureHeart(scene);
  preloadUtilityIcons(scene);
}

export function createAdventureHeader(
  scene:Phaser.Scene, character:string,
  remember:<T extends Phaser.GameObjects.GameObject>(object:T)=>T = object=>object
) {
  remember(scene.add.image(960,90,'playable-hudFrame').setDisplaySize(1880,164).setScrollFactor(0).setDepth(1000));
  const lives=remember(createAdventureLivesBadge(scene,228,86,1,true));
  const name=remember(scene.add.text(300,86,character,{
    fontFamily:'Georgia, Times New Roman, serif',fontSize:'38px',color:'#2a1808',fontStyle:'bold',
    stroke:'#f4e0a8',strokeThickness:4
  }).setOrigin(0,.5).setScrollFactor(0).setDepth(1005).setName('Nombre del jugador'));

  const status=remember(scene.add.text(960,86,'',{
    fontFamily:'Arial',fontSize:'30px',color:'#2a1808',fontStyle:'bold',align:'center'
  }).setOrigin(.5).setScrollFactor(0).setDepth(1005).setName('Título de pantalla'));
  const strip=createUtilityItemStrip(scene,1514);
  remember(strip.group);

  const coinX=1562, coinTextX=1598, centerY=86;
  const coinImage=remember(scene.add.image(coinX,centerY,'playable-coin').setDisplaySize(47,47)
    .setScrollFactor(0).setDepth(1004));
  const coinCounter=remember(scene.add.text(coinTextX,centerY,'',{
    fontFamily:'Arial',fontSize:'36px',color:'#2a1808',fontStyle:'bold'
  }).setOrigin(0,.5).setScrollFactor(0).setDepth(1005));
  const fitAmount=()=>coinCounter.setScale(Math.min(1,88/Math.max(1,coinCounter.width)));
  bindCoinCounter(coinCounter,fitAmount);
  remember(createAdventureMenuButton(scene,1722,centerY,.9));

  let titleLeftEdge=0;
  function updateStatus(text:string):void {
    const utilityEdge=strip.leftEdge();
    if(status.text===text&&titleLeftEdge===utilityEdge)return;
    titleLeftEdge=utilityEdge;
    const available=Math.min(600,utilityEdge-534);
    status.setX(Math.min(960,utilityEdge-18-available/2)).setFontSize(30).setWordWrapWidth(0).setText(text);
    if(status.width>available)status.setFontSize(Math.max(22,Math.floor(30*available/status.width)));
    if(status.width>available)status.setWordWrapWidth(available,true);
    status.setScale(1,Math.min(1,61/Math.max(1,status.height)));
  }
  function updateItems(items:UtilityItems):void {
    strip.render(items);
    updateStatus(status.text);
  }
  function pulseCoins():void {
    scene.tweens.killTweensOf([coinImage,coinCounter]);
    coinImage.setX(coinX);coinCounter.setX(coinTextX);
    scene.tweens.add({targets:[coinImage,coinCounter],x:'+=6',duration:55,yoyo:true,repeat:3,ease:'Sine.easeInOut'});
  }
  return {lives,name,status,strip,updateStatus,updateItems,pulseCoins};
}
