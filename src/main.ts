import * as Phaser from 'phaser';
import './style.css';
import { IntroScene } from './scenes/IntroScene';
import { CharacterSelectScene } from './scenes/CharacterSelectScene';
import { TrainingScene } from './scenes/TrainingScene';
import { CabinOneScene } from './scenes/CabinOneScene';
import { CabinTwoScene } from './scenes/CabinTwoScene';
import { CabinThreeScene } from './scenes/CabinThreeScene';
import { VillageCabinScene } from './scenes/VillageCabinScene';
import { ChurchInteriorScene } from './scenes/ChurchInteriorScene';
import { GameOverScene } from './scenes/GameOverScene';
import { WorldMapScene } from './scenes/WorldMapScene';
import { AldeaScene } from './scenes/AldeaScene';
import { FireLandsScene } from './scenes/FireLandsScene';
import { FireVolcanoScene } from './scenes/FireVolcanoScene';
import { FireJewelRevealScene } from './scenes/FireJewelRevealScene';
import { JewelInventoryScene } from './scenes/JewelInventoryScene';
import { DesertScene } from './scenes/DesertScene';
import { TempleScene } from './scenes/TempleScene';
import { DesertMarketScene } from './scenes/DesertMarketScene';
import { MazeScene } from './scenes/MazeScene';
import { DesertJewelRevealScene } from './scenes/DesertJewelRevealScene';
import { EmeraldSeaScene } from './scenes/EmeraldSeaScene';
import { DevMenuScene } from './scenes/DevMenuScene';
import { installTrainingGameOverHook } from './gameOverHook';
import { installTrainingTerrainRefinement } from './trainingTerrainRefinement';
import { installTianaSideWalkRefinement } from './tianaSideWalkRefinement';
import { installTianaPhysicsRefinement } from './tianaPhysicsRefinement';
import { installLupeCharacterRefinement } from './lupeCharacterRefinement';
import { installCabinOneTransitionRefinement } from './cabinOneTransitionRefinement';
import { installWorldMapTransitionRefinement } from './worldMapTransitionRefinement';
import { installWorldMapVisualRefinement } from './worldMapVisualRefinement';
import { installHdRenderingRefinement } from './hdRenderingRefinement';
import { installDevMenuRefinement } from './devMenuRefinement';
import { installArkanisTypography, waitForArkanisFont } from './arkanisTypography';
import { installAldeaVillageRefinement } from './aldeaVillageRefinement';
import { installAldeaFountainRefinement } from './aldeaFountainRefinement';
import { installVillageVisualAndAccessRefinement } from './villageVisualAndAccessRefinement';
import { installChurchEntranceRefinement } from './churchEntranceRefinement';
import { installPlayerProgressBridge } from './playerProgressBridge';
import { installInteriorGridRefinement } from './interiorGridRefinement';
import { installAldeaWalkableGridRefinement } from './aldeaWalkableGridRefinement';

installArkanisTypography();
installTrainingGameOverHook();
installTrainingTerrainRefinement();
installTianaSideWalkRefinement();
installTianaPhysicsRefinement();
installLupeCharacterRefinement();
installCabinOneTransitionRefinement();
installWorldMapTransitionRefinement();
installWorldMapVisualRefinement();
installHdRenderingRefinement();
installDevMenuRefinement();
installAldeaVillageRefinement();
installAldeaFountainRefinement();
installVillageVisualAndAccessRefinement();
installChurchEntranceRefinement();
installPlayerProgressBridge();
installInteriorGridRefinement();
installAldeaWalkableGridRefinement();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.WEBGL,
  parent: 'game',
  width: 1920,
  height: 1080,
  backgroundColor: '#111111',
  pixelArt: false,
  render: {
    antialias: true,
    antialiasGL: true,
    roundPixels: false,
    powerPreference: 'high-performance',
    mipmapFilter: 'LINEAR_MIPMAP_LINEAR'
  },
  physics: {
    default: 'arcade',
    arcade: {
      debug: false
    }
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  scene: [
    IntroScene,
    CharacterSelectScene,
    TrainingScene,
    CabinOneScene,
    CabinTwoScene,
    CabinThreeScene,
    VillageCabinScene,
    ChurchInteriorScene,
    WorldMapScene,
    AldeaScene,
    FireLandsScene,
    FireVolcanoScene,
    FireJewelRevealScene,
    JewelInventoryScene,
    DesertScene,
    TempleScene,
    DesertMarketScene,
    MazeScene,
    DesertJewelRevealScene,
    EmeraldSeaScene,
    DevMenuScene,
    GameOverScene
  ]
};

async function bootGame(): Promise<void> {
  await waitForArkanisFont();
  new Phaser.Game(config);
}

void bootGame();
