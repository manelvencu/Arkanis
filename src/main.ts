import { COIN_REGISTRY_KEY, observeCoinBalance } from './coinWallet';
import * as Phaser from 'phaser';
import './style.css';
import { installAdventurePause } from './adventurePause';
import { installGamepadSupport } from './gamepadSupport';
import { installHiddenDevMenu } from './hiddenDevMenu';
import { installTouchControlsShortcut } from './touchControlVisibility';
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
import { CrocodileRiverScene } from './scenes/CrocodileRiverScene';
import { CrocodileFallsScene } from './scenes/CrocodileFallsScene';
import { CrocodileSpiritScene } from './scenes/CrocodileSpiritScene';
import { CrocodileJewelRevealScene } from './scenes/CrocodileJewelRevealScene';
import { DarkForestScene } from './scenes/DarkForestScene';
import { DarkForestTrialScene } from './scenes/DarkForestTrialScene';
import { DarkForestFinalScene } from './scenes/DarkForestFinalScene';
import { DarkForestJewelRevealScene } from './scenes/DarkForestJewelRevealScene';
import { AldeaScene } from './scenes/AldeaScene';
import { FireWorkshopScene } from './scenes/FireWorkshopScene';
import { FireSaveCabinScene } from './scenes/FireSaveCabinScene';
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
import { EmeraldVoyageScene } from './scenes/EmeraldVoyageScene';
import { EmeraldSanctuaryScene } from './scenes/EmeraldSanctuaryScene';
import { EmeraldJewelRevealScene } from './scenes/EmeraldJewelRevealScene';
import { LostIslandScene } from './scenes/LostIslandScene';
import { IslandTempleScene } from './scenes/IslandTempleScene';
import { IslandJewelRevealScene } from './scenes/IslandJewelRevealScene';
import { FrozenMountainsScene } from './scenes/FrozenMountainsScene';
import { FrozenFishingScene } from './scenes/FrozenFishingScene';
import { FrozenJewelRevealScene } from './scenes/FrozenJewelRevealScene';
import { IslandReturnVoyageScene } from './scenes/IslandReturnVoyageScene';
import { FrozenMountainsArrivalScene } from './scenes/FrozenMountainsArrivalScene';
import { DevMenuScene } from './scenes/DevMenuScene';
import { installWorldMapVisualRefinement } from './worldMapVisualRefinement';
import { installArkanisTypography, waitForArkanisFont } from './arkanisTypography';
import { installAldeaVillageRefinement } from './aldeaVillageRefinement';
import { installAldeaFountainRefinement } from './aldeaFountainRefinement';
import { installVillageVisualAndAccessRefinement } from './villageVisualAndAccessRefinement';
import { installChurchEntranceRefinement } from './churchEntranceRefinement';
import { installPlayerProgressBridge } from './playerProgressBridge';
import { installInteriorGridRefinement } from './interiorGridRefinement';
import { installAldeaWalkableGridRefinement } from './aldeaWalkableGridRefinement';

installArkanisTypography();
installWorldMapVisualRefinement();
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
  callbacks: {
    postBoot: game => {
      installTouchControlsShortcut(game);
      installHiddenDevMenu(game);
      installAdventurePause(game);
      installGamepadSupport(game);
      // Compatibility projection only: no scene reads Registry to restore money.
      const stop = observeCoinBalance(balance => game.registry.set(COIN_REGISTRY_KEY, balance));
      game.events.once(Phaser.Core.Events.DESTROY, stop);
    }
  },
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
    FireWorkshopScene,
    FireSaveCabinScene,
    FireVolcanoScene,
    FireJewelRevealScene,
    JewelInventoryScene,
    DesertScene,
    TempleScene,
    DesertMarketScene,
    MazeScene,
    DesertJewelRevealScene,
    EmeraldSeaScene,
    EmeraldVoyageScene,
    EmeraldSanctuaryScene,
    EmeraldJewelRevealScene,
    LostIslandScene,
    IslandTempleScene,
    IslandJewelRevealScene,
    IslandReturnVoyageScene,
    FrozenMountainsArrivalScene,
    FrozenMountainsScene,
    DarkForestScene,
    DarkForestTrialScene,
    DarkForestFinalScene,
    DarkForestJewelRevealScene,
    CrocodileRiverScene,
    CrocodileFallsScene,
    CrocodileSpiritScene,
    CrocodileJewelRevealScene,
    FrozenFishingScene,
    FrozenJewelRevealScene,
    DevMenuScene,
    GameOverScene
  ]
};

async function bootGame(): Promise<void> {
  await waitForArkanisFont();
  new Phaser.Game(config);
}

void bootGame();
