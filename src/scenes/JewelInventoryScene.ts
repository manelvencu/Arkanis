import * as Phaser from 'phaser';
import { getCollectedFragmentCount, getVillageProgress } from '../villageProgress';
import { addCrocodileHolderInlay, preloadCrocodileHolderInlay, addForestHolderInlay, jewelHolderTexture, preloadForestHolderInlay, preloadJewelHolderAssets } from '../jewelHolder';

/** Read-only view of the fragments actually earned during this adventure. */
export class JewelInventoryScene extends Phaser.Scene {
  private source = '';
  private closing = false;
  constructor() { super('JewelInventoryScene'); }
  init(data: { sourceSceneKey?: string } = {}): void {
    this.source = data.sourceSceneKey ?? '';
    this.closing = false;
  }
  preload(): void {
    preloadJewelHolderAssets(this);
    if (getVillageProgress().darkForestFragmentObtained) preloadForestHolderInlay(this);
    if (getVillageProgress().crocodileFragmentObtained) preloadCrocodileHolderInlay(this);
  }
  create(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    this.add.rectangle(cx, height / 2, width, height, 0x000000, 1);
    this.add.text(cx, 75, 'Portador de la Joya de Arkanis', {
      fontFamily: 'Georgia, serif', fontSize: '51px', fontStyle: 'bold', color: '#f5cb6b'
    }).setOrigin(0.5);
    const size = height * 0.65;
    this.add.image(cx, height * 0.49, jewelHolderTexture()).setDisplaySize(size, size);
    const p = getVillageProgress();
    if (p.darkForestFragmentObtained) addForestHolderInlay(this, cx, height * 0.49, size);
    if (p.crocodileFragmentObtained) addCrocodileHolderInlay(this, cx, height * 0.49, size);
    const list = [p.fireFragmentObtained && 'Tierras del Fuego', p.desertFragmentObtained && 'Desierto de Mil Soles', p.seaFragmentObtained && 'Mar Esmeralda', p.islandFragmentObtained && 'La Isla Perdida',p.frozenFragmentObtained&&'Las Montañas Heladas',p.darkForestFragmentObtained&&'El Bosque Oscuro',p.crocodileFragmentObtained&&'Río de los Cocodrilos'].filter(Boolean).join(' · ');
    this.add.text(cx, height - 170, `${getCollectedFragmentCount()} de 8 fragmentos${list ? `\n${list}` : ''}`, {
      fontFamily: 'Georgia, serif', fontSize: '28px', color: '#f8e4ba', align: 'center', lineSpacing: 8, wordWrap: { width: width * .88 }
    }).setOrigin(0.5);
    const close = this.add.text(cx, height - 70, 'Volver a la aventura', {
      fontFamily: 'Georgia, serif', fontSize: '30px', color: '#f5e1b4', backgroundColor: '#4e3221',
      padding: { left: 28, right: 28, top: 12, bottom: 12 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    const go = () => {
      if (this.closing) return;
      this.closing = true;
      if (this.source && this.scene.isPaused(this.source)) this.scene.resume(this.source);
      this.scene.stop();
    };
    close.on('pointerdown', go);
    this.input.keyboard?.on('keydown-ESC', go);
    this.input.keyboard?.on('keydown-J', go);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-ESC', go);
      this.input.keyboard?.off('keydown-J', go);
    });
  }
}
