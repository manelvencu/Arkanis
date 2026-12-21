import { FOREST_BACKGROUND_TILES, DARK_FOREST_WIDTH, DARK_FOREST_HEIGHT } from './darkForestCourse';
import { RIVER_BANKS, RIVER_HEIGHT, RIVER_RAPIDS, RIVER_SPAWN, RIVER_WATERFALL, riverChannelAt } from './crocodileRiverCourse';
import { MOUNTAIN_SECTIONS, MOUNTAIN_IGLOO, MOUNTAIN_WIDTH } from './frozenMountainCourse';

type Point = { x:number; y:number };
type World = 'fire'|'desert'|'sea'|'island'|'mountain'|'forest'|'river';
const WORLDS: Record<string, World> = {
  FireLandsScene:'fire', FireWorkshopScene:'fire', FireSaveCabinScene:'fire', FireVolcanoScene:'fire',
  DesertScene:'desert', DesertMarketScene:'desert', TempleScene:'desert', MazeScene:'desert',
  EmeraldSeaScene:'sea', EmeraldVoyageScene:'sea', EmeraldSanctuaryScene:'sea', IslandReturnVoyageScene:'sea',
  LostIslandScene:'island', IslandTempleScene:'island',
  FrozenMountainsArrivalScene:'mountain', FrozenMountainsScene:'mountain', FrozenFishingScene:'mountain',
  DarkForestScene:'forest', DarkForestTrialScene:'forest', DarkForestFinalScene:'forest',
  CrocodileRiverScene:'river', CrocodileFallsScene:'river', CrocodileSpiritScene:'river'
};
const names: Record<World,string> = {
  fire:'Tierras del Fuego', desert:'Desierto de Mil Soles', sea:'Mar Esmeralda', island:'La Isla Perdida',
  mountain:'Las Montañas Heladas', forest:'El Bosque Oscuro', river:'Río de los Cocodrilos'
};
export const worldMapName = (scene: string):string | undefined => {
  const world = WORLDS[scene];
  return world ? names[world] : undefined;
};
const createSvg = (w:number,h:number,body:string) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
  svg.setAttribute('aria-hidden','true');
  svg.innerHTML = body;
  return svg;
};
const pin = (x:number,y:number) => `<circle class="map-pin" cx="${x}" cy="${y}" r="8"/>`;
const dot = (x:number,y:number,label:string, align='start') =>
  `<circle class="map-landmark" cx="${x}" cy="${y}" r="4"/><text x="${x+(align==='end'?-10:10)}" y="${y+4}" text-anchor="${align}">${label}</text>`;

function illustrated(art:string[],width:number,height:number,position?:Point):HTMLElement {
  const panel = document.createElement('div');
  panel.className='adventure-map-art';
  panel.style.aspectRatio=`${width} / ${height}`;
  if(art.length===4)panel.classList.add('map-quadrants');
  for(const path of art){
    const img = document.createElement('img');img.src=path;img.alt='';panel.append(img);
  }
  if(position){
    const marker = document.createElement('i');marker.className='map-position';
    marker.style.left=100*position.x+'%';marker.style.top=100*position.y+'%';
    panel.append(marker);
  }
  return panel;
}
export function renderAdventureMap(scene:string,position?:Point):Element {
  switch(WORLDS[scene]){
    case 'forest':
      return illustrated(FOREST_BACKGROUND_TILES.map(t=>t.path),DARK_FOREST_WIDTH,DARK_FOREST_HEIGHT,position);
    case 'desert':
      return illustrated(['./assets/world/desert/desert-world-01.png'],3,1,position);
    case 'island':
      return illustrated([scene==='LostIslandScene'?'./assets/world/lost-island-shore.webp':
        './assets/world/lost-island/interior.webp'],3,2,position);
    case 'fire':
      return illustrated(['./assets/world/fire-lands-world-01.webp'],4,3,position);
    case 'mountain': {
      const px=(x:number)=>42+636*x/MOUNTAIN_WIDTH;
      const py=(y:number)=>48+(y-570)/7;
      const route=[...MOUNTAIN_SECTIONS.map(s=>[px(s.start),py(s.y)]),[678,py(MOUNTAIN_SECTIONS[13].y)]];
      const sig=route.map(p=>p.join(',')).join(' ');
      const index=position ? Math.max(0, MOUNTAIN_SECTIONS.findIndex(s=>Math.min(MOUNTAIN_WIDTH-1,position.x)<s.end)) : scene==='FrozenFishingScene'?6:0;
      const loc=position ? {x:px(position.x),y:py(MOUNTAIN_SECTIONS[index].y)} : {x:scene==='FrozenFishingScene'?px(MOUNTAIN_IGLOO.x):42,y:py(MOUNTAIN_SECTIONS[index].y)};
      return createSvg(720,267,`<polygon points="8,237 ${sig} 712,237" fill="#36545c"/><polyline points="${sig}"/>
        ${route.slice(1,-1).map(([x,y])=>`<circle class="map-landmark" cx="${x}" cy="${y}" r="4"/>`).join('')}
        ${dot(42,py(1680)+32,'Llegada')}${dot(px(MOUNTAIN_IGLOO.x),30,'Iglú')}${dot(677,py(1650)+33,'Salida','end')}
        ${pin(loc.x,loc.y)}<text x="360" y="249" text-anchor="middle">${MOUNTAIN_SECTIONS[index].title}</text>`);
    }
    case 'river': {
      const px=(y:number)=>35+650*y/RIVER_HEIGHT;
      const py=(x:number)=>107+(x-480)*.22;
      const route=Array.from({length:56},(_,i)=>{const y=i*RIVER_HEIGHT/55;return `${px(y)},${py(riverChannelAt(y).center)}`;}).join(' ');
      const hero=position??(scene==='CrocodileRiverScene'?RIVER_SPAWN:RIVER_WATERFALL);
      return createSvg(720,240,`<polyline class="map-river" points="${route}"/><polyline points="${route}"/>
        ${RIVER_RAPIDS.map(r=>`<path class="map-rapids" d="M${px(r.from)},183 H${px(r.to)}"/>`).join('')}
        ${RIVER_BANKS.map((b,i)=>{
          const x=px(b.y),y=py(b.x), left=i%2===0;
          return `<path class="map-leader" d="M${x},${y} V${left?58:151}"/>${dot(x,left?44:161,b.name,i>=3?'end':'start')}`;
        }).join('')}
        ${dot(35,120,'Salida al río')}${dot(682,123,'Cascada','end')}${pin(px(hero.y),py(hero.x))}
        <text x="360" y="223" text-anchor="middle">Los trazos ámbar indican rápidos</text>`);
    }
    default:
      return createSvg(720,330,`<path class="sea-map" d="M124 253 Q166 247 218 188 T359 160 Q455 175 608 79"/>
        <path class="sea-map" d="M359 160 Q471 241 627 252" opacity=".48"/>
        ${dot(112,267,'La orilla')}${dot(358,148,'Templo de las Mareas')}${dot(607,65,'La Isla Perdida','end')}
        ${dot(627,266,'Montañas Heladas','end')}
        ${pin(scene==='EmeraldSanctuaryScene'?359:124,scene==='EmeraldSanctuaryScene'?160:253)}`);
  }
}
