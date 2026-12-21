import * as Phaser from 'phaser';
import { helpButton } from '../playerHelp';
import { characters } from '../gameData';
import { portraitData } from '../assets/portraits';
import { resetVillageProgress } from '../villageProgress';
import { FIRE_ADVENTURE_REGISTRY_PREFIX } from '../fireLandsAdventure';

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 540;
const HD_SCALE = 2;

export class CharacterSelectScene extends Phaser.Scene {
  constructor() {
    super('CharacterSelectScene');
  }

  preload(): void {
    this.load.image('logo-arkanis', './assets/ui/logo-arkanis.png');

    characters.forEach((character) => {
      this.load.image(`portrait-${character.id}`, character.id === 'manel' || character.id === 'cintia'
        ? `./assets/characters/${character.id}/portrait.webp` : portraitData[character.id]);
    });
  }

  create(): void {
    const width = LOGICAL_WIDTH;
    const height = LOGICAL_HEIGHT;
    this.cameras.main.setBounds(0, 0, width, height);
    this.cameras.main.setZoom(HD_SCALE);
    this.cameras.main.centerOn(width / 2, height / 2);

    this.add.rectangle(width / 2, height / 2, width, height, 0x161326);

    const logo = this.add.image(width / 2, 47, 'logo-arkanis');
    logo.setScale(Math.min(330 / logo.width, 72 / logo.height));

    this.add.text(width / 2, 101, 'Selección de jugador', {
      fontFamily: 'Arial',
      fontSize: '20px',
      color: '#ffffff'
    }).setOrigin(0.5);

    const positions = [
      { x: width / 2 - 125, y: 210 },
      { x: width / 2 + 125, y: 210 },
      { x: width / 2 - 125, y: 408 },
      { x: width / 2 + 125, y: 408 }
    ];

    let starting = false;
    let selected = 0;
    const cards: Array<{select:()=>void; unselect:()=>void; start:()=>void}> = [];
    characters.forEach((character, index) => {
      const { x, y } = positions[index];

      const card = this.add.rectangle(x, y, 210, 180, 0x282238)
        .setStrokeStyle(4, 0x82788f)
        .setInteractive({ useHandCursor: true });

      const portrait = this.add.image(x, y - 12, `portrait-${character.id}`)
        .setDisplaySize(150, 150);

      const name = this.add.text(x, y + 74, character.name, {
        fontFamily: 'Arial',
        fontSize: '20px',
        color: '#f4f0f8',
        fontStyle: 'bold'
      }).setOrigin(0.5);

      const select = (): void => {
        card.setStrokeStyle(6, 0xf4c542);
        portrait.setDisplaySize(154, 154);
        name.setColor('#f8d96b');
      };

      const unselect = (): void => {
        card.setStrokeStyle(4, 0x82788f);
        portrait.setDisplaySize(150, 150);
        name.setColor('#f4f0f8');
      };

      const start = () => {
        if (starting) return;
        starting = true;
        select();
        this.time.delayedCall(120, () => {
          resetVillageProgress();
          this.registry.remove(FIRE_ADVENTURE_REGISTRY_PREFIX + character.id);
          this.scene.start('TrainingScene', { characterId: character.id });
        });
      };
      cards.push({select,unselect,start});
      card.on('pointerover', () => focus(index));
      card.on('pointerdown', start);
    });
    function focus(index:number):void {
      if(starting)return;
      selected=index;
      cards.forEach((card,i)=>i===selected?card.select():card.unselect());
    }
    const navigate=(event:KeyboardEvent)=>{
      if(starting)return;
      let next=selected;
      if(event.code==='ArrowLeft')next=selected%2===1?selected-1:selected;
      else if(event.code==='ArrowRight')next=selected%2===0?selected+1:selected;
      else if(event.code==='ArrowUp')next=selected>=2?selected-2:selected;
      else if(event.code==='ArrowDown')next=selected<2?selected+2:selected;
      else if(event.code==='Space'||event.code==='Enter'){cards[selected]?.start();return;}
      if(next!==selected&&next<cards.length)focus(next);
    };
    focus(0);
    this.input.keyboard?.on('keydown',navigate);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>this.input.keyboard?.off('keydown',navigate));

    helpButton(this, width - 113, height - 33);
    this.add.text(width / 2, height - 18, 'Toca un personaje o elige con la cruceta y pulsa A', {
      fontFamily: 'Arial',
      fontSize: '14px',
      color: '#c9c1d2'
    }).setOrigin(0.5);
  }
}
