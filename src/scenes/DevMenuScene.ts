import * as Phaser from 'phaser';
import type { CharacterId } from '../gameData';
import { seedPriorFragmentsForDevJump } from '../villageProgress';

interface DevMenuData {
  sourceSceneKey?: string;
  characterId?: CharacterId;
}

interface DevEntry {
  label: string;
  sceneKey: string;
  data?: Record<string, unknown>;
  priorFragments?: Parameters<typeof seedPriorFragmentsForDevJump>[0];
}

interface DevSection {
  title: string;
  entries: DevEntry[];
}

const VIEW_WIDTH = 1920;
const VIEW_HEIGHT = 1080;
const TOP_MARGIN = 150;
const BOTTOM_MARGIN = 80;
const ROW_HEIGHT = 58;
const SECTION_GAP = 34;

export class DevMenuScene extends Phaser.Scene {
  private sourceSceneKey?: string;
  private characterId: CharacterId = 'tiana';
  private listContainer?: Phaser.GameObjects.Container;
  private contentHeight = 0;
  private scrollY = 0;
  private activeScrollPointerId: number | null = null;
  private lastPointerY = 0;
  private touchStartY = 0;
  private touchDragged = false;

  constructor() {
    super('DevMenuScene');
  }

  init(data: DevMenuData): void {
    this.sourceSceneKey = data.sourceSceneKey;
    this.characterId = data.characterId ?? 'tiana';
    this.scrollY = 0;
    this.activeScrollPointerId = null;
    this.touchDragged = false;
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#050505');

    this.add.text(70, 48, 'MENÚ DE DESARROLLO', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '42px',
      color: '#ffffff',
      fontStyle: 'bold'
    });

    this.add.text(70, 102, 'Selecciona una pantalla · Arrastra / rueda / ↑↓ para desplazarte · ESC para volver', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '22px',
      color: '#aaaaaa'
    });

    const sections = this.buildSections();
    const container = this.add.container(0, TOP_MARGIN);
    this.listContainer = container;

    // El contenido desplazable no debe invadir el título ni el pie del menú.
    const clip = this.make.graphics({ x: 0, y: 0 });
    clip.fillStyle(0xffffff);
    clip.fillRect(0, TOP_MARGIN, VIEW_WIDTH, VIEW_HEIGHT - TOP_MARGIN - BOTTOM_MARGIN);
    container.setMask(clip.createGeometryMask());

    let y = 0;
    sections.forEach((section) => {
      const heading = this.add.text(90, y, section.title, {
        fontFamily: 'Arial, sans-serif',
        fontSize: '24px',
        color: '#d6b96e',
        fontStyle: 'bold'
      });
      container.add(heading);
      y += 42;

      section.entries.forEach((entry) => {
        const item = this.add.text(110, y, entry.label, {
          fontFamily: 'Arial, sans-serif',
          fontSize: '30px',
          color: '#f2f2f2',
          backgroundColor: '#171717',
          padding: { left: 18, right: 18, top: 10, bottom: 10 },
          fixedWidth: 820
        })
          .setInteractive({ useHandCursor: true });

        item.on('pointerover', () => item.setStyle({ backgroundColor: '#303030', color: '#ffffff' }));
        item.on('pointerout', () => item.setStyle({ backgroundColor: '#171717', color: '#f2f2f2' }));
        // Abrimos al SOLTAR y únicamente si fue un toque: deslizar el dedo
        // sobre un botón jamás debe abrir una pantalla por accidente.
        let pressedPointerId: number | null = null;
        let pressedAt = -1;
        item.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
          pressedPointerId = pointer.id;
          pressedAt = pointer.downTime;
        });
        item.on('pointerup', (pointer: Phaser.Input.Pointer) => {
          if (this.touchDragged || pointer.id !== pressedPointerId || pointer.downTime !== pressedAt) return;
          pressedPointerId = null;
          this.goTo(entry);
        });

        container.add(item);
        y += ROW_HEIGHT;
      });

      y += SECTION_GAP;
    });

    this.contentHeight = y;
    this.applyScroll();

    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _objects: Phaser.GameObjects.GameObject[], _dx: number, dy: number) => {
      this.scrollBy(dy * 0.7);
    });

    // Scroll táctil: acepta arrastrar sobre las propias opciones y sobre el fondo.
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.activeScrollPointerId = pointer.id;
      this.lastPointerY = pointer.y;
      this.touchStartY = pointer.y;
      this.touchDragged = false;
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!pointer.isDown || pointer.id !== this.activeScrollPointerId) return;
      const changeY = pointer.y - this.lastPointerY;
      this.lastPointerY = pointer.y;
      if (Math.abs(pointer.y - this.touchStartY) > 12) this.touchDragged = true;
      if (this.touchDragged) this.scrollBy(-changeY);
    });
    const endTouchScroll = (pointer: Phaser.Input.Pointer) => {
      if (pointer.id === this.activeScrollPointerId) this.activeScrollPointerId = null;
      // touchDragged se conserva hasta el siguiente pointerdown, para impedir
      // que un pointerup de un elemento se convierta en una selección accidental.
    };
    this.input.on('pointerup', endTouchScroll);
    this.input.on('pointerupoutside', endTouchScroll);

    this.input.keyboard?.on('keydown-UP', () => this.scrollBy(-70));
    this.input.keyboard?.on('keydown-DOWN', () => this.scrollBy(70));
    this.input.keyboard?.on('keydown-PAGEUP', () => this.scrollBy(-420));
    this.input.keyboard?.on('keydown-PAGEDOWN', () => this.scrollBy(420));
    this.input.keyboard?.once('keydown-ESC', () => this.closeMenu());
  }

  private buildSections(): DevSection[] {
    const characterData = { characterId: this.characterId };
    return [
      {
        title: 'INICIO',
        entries: [
          { label: 'Intro', sceneKey: 'IntroScene' },
          { label: 'Selección de personaje', sceneKey: 'CharacterSelectScene' }
        ]
      },
      {
        title: 'ENTRENAMIENTO',
        entries: [
          { label: 'Zona de entrenamiento', sceneKey: 'TrainingScene', data: characterData },
          { label: 'Cabaña 1', sceneKey: 'CabinOneScene', data: characterData },
          { label: 'Cabaña 2', sceneKey: 'CabinTwoScene', data: characterData },
          { label: 'Cabaña 3', sceneKey: 'CabinThreeScene', data: characterData }
        ]
      },
      {
        title: 'HISTORIA',
        entries: [
          { label: 'Secuencia joya + mapa', sceneKey: 'WorldMapScene', data: characterData },
          { label: 'Mapa de Arkanis directamente', sceneKey: 'WorldMapScene', data: { ...characterData, startAtMap: true } }
        ]
      },
      {
        title: 'MUNDO 1 — LA ALDEA',
        entries: [
          { label: 'Entrada a La Aldea', sceneKey: 'AldeaScene', data: characterData }
        ]
      },
      {
        title: 'MUNDO 2 — LAS TIERRAS DEL FUEGO',
        entries: [
          { label: 'Entrada a Las Tierras del Fuego', sceneKey: 'FireLandsScene', priorFragments: 0, data: characterData },
          { label: 'Interior del volcán (prueba del desafío)', sceneKey: 'FireVolcanoScene', priorFragments: 0, data: characterData }
        ]
      },
      {
        title: 'MUNDO 3 — EL DESIERTO DE MIL SOLES',
        entries: [
          { label: 'Entrada al Desierto', sceneKey: 'DesertScene', priorFragments: 1, data: characterData },
          { label: 'Escenario 1 — El Templo', sceneKey: 'TempleScene', priorFragments: 1, data: characterData },
          { label: 'Tienda de alfombras', sceneKey: 'DesertMarketScene', priorFragments: 1, data: characterData },
          { label: 'Escenario 3 — Laberinto', sceneKey: 'MazeScene', priorFragments: 1, data: characterData }
        ]
      },
      {
        title: 'MUNDO 4 — MAR ESMERALDA',
        entries: [
          { label: 'La orilla · construcción de la balsa', sceneKey: 'EmeraldSeaScene', priorFragments: 2, data: characterData },
          { label: 'Travesía marítima (prueba)', sceneKey: 'EmeraldVoyageScene', priorFragments: 2, data: characterData },
          { label: 'Santuario de las Mareas (prueba del puzle)', sceneKey: 'EmeraldSanctuaryScene', priorFragments: 2, data: characterData }
        ]
      },
      {
        title: 'MUNDO 5 — LA ISLA PERDIDA',
        entries: [
          { label: 'La Isla Perdida · aventura', sceneKey: 'LostIslandScene', priorFragments: 3, data: characterData },
          { label: 'Templo de la Luz (prueba)', sceneKey: 'IslandTempleScene', priorFragments: 3, data: characterData },
          { label: 'Mar Esmeralda · travesía de regreso (prueba)', sceneKey: 'IslandReturnVoyageScene', priorFragments: 4, data: characterData }
        ]
      },
      {
        title: 'MUNDO 6 — LAS MONTAÑAS HELADAS',
        entries: [
          { label: 'Llegada a Las Montañas Heladas', sceneKey: 'FrozenMountainsArrivalScene', priorFragments: 4, data: characterData },
          { label: 'Las Montañas Heladas · ascenso', sceneKey: 'FrozenMountainsScene', priorFragments: 4, data: characterData },
          { label: 'Iglú · reto de pesca (prueba)', sceneKey: 'FrozenFishingScene', priorFragments: 4, data: characterData }
        ]
      },
      {
        title: 'MUNDO 7 — EL BOSQUE OSCURO',
        entries: [
          { label: 'El Bosque Oscuro · aventura', sceneKey: 'DarkForestScene', priorFragments: 5, data: characterData }
        ]
      },
      {
        title: 'MUNDO 8 — EL RÍO DE LOS COCODRILOS',
        entries: [
          { label: 'El Río de los Cocodrilos · descenso', sceneKey: 'CrocodileRiverScene', priorFragments: 6, data: characterData }
        ]
      }
    ];
  }

  private scrollBy(delta: number): void {
    const visibleHeight = VIEW_HEIGHT - TOP_MARGIN - BOTTOM_MARGIN;
    const maxScroll = Math.max(0, this.contentHeight - visibleHeight);
    this.scrollY = Phaser.Math.Clamp(this.scrollY + delta, 0, maxScroll);
    this.applyScroll();
  }

  private applyScroll(): void {
    this.listContainer?.setY(TOP_MARGIN - this.scrollY);
  }

  private closeMenu(): void {
    const source = this.sourceSceneKey;
    this.scene.stop();
    if (source && this.scene.isSleeping(source)) {
      this.scene.wake(source);
    }
  }

  private goTo(entry: DevEntry): void {
    // A cabin or jewel animation can leave its parent scene asleep/paused.
    // Once a direct jump is chosen, discard the previous scene stack rather
    // than leave stale scenes waiting to wake. ESC still resumes the original.
    for (const scene of this.game.scene.getScenes(false)) {
      const key = scene.scene.key;
      if (key !== this.scene.key && (this.scene.isActive(key) || this.scene.isSleeping(key) || this.scene.isPaused(key))) {
        this.scene.stop(key);
      }
    }
    if (entry.priorFragments !== undefined) seedPriorFragmentsForDevJump(entry.priorFragments);
    this.scene.start(entry.sceneKey, entry.data ?? {});
  }
}
