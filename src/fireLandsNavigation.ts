/** Exterior houses and refuges across the Fire Lands.
 * Positions and dimensions use the same 1400 × 1050 reference as navigation.
 * Anchor is the middle of the visible front edge (feet / ground depth).
 */
type FireHouseKind = 'rock-round' | 'basalt-cottage' | 'rock-cave' | 'family-house';
export const FIRE_LANDS_HOUSES: readonly {
  id: string; kind: FireHouseKind; x: number; y: number; width: number; height: number; footprintDepth: number;
}[] = [
  { id: 'rock-round', kind: 'rock-round', x: 380, y: 645, width: 78, height: 68, footprintDepth: 25 },
  { id: 'basalt-cottage', kind: 'basalt-cottage', x: 535, y: 637, width: 79, height: 68, footprintDepth: 26 },
  { id: 'rock-cave', kind: 'rock-cave', x: 430, y: 741, width: 80, height: 80, footprintDepth: 28 },
  { id: 'family-house', kind: 'family-house', x: 548, y: 721, width: 84, height: 79, footprintDepth: 31 },
  // Lower quarry workshops, shelter overlooking the mine, and eastern watch.
  { id: 'quarry-home', kind: 'basalt-cottage', x: 1084, y: 844, width: 65, height: 57, footprintDepth: 20 },
  { id: 'quarry-shelter', kind: 'rock-round', x: 1148, y: 776, width: 56, height: 49, footprintDepth: 17 },
  { id: 'watch-house', kind: 'family-house', x: 1237, y: 522, width: 55, height: 52, footprintDepth: 18 },
  { id: 'crossroads-refuge', kind: 'rock-cave', x: 705, y: 317, width: 57, height: 56, footprintDepth: 18 }
];

export const FIRE_LANDS_ART_SCALE = 4096 / 1400;

// Exterior prop catalog. Coordinates and sizes match the same 1400 × 1050
// reference as houses. Each placed object blocks only its feet-level footprint.
export const FIRE_LANDS_PROP_TYPES = {
  'basalt-bench': { width: 19, height: 11.4, footprintWidth: 16, footprintDepth: 5.5 },
  'forge': { width: 58, height: 55, footprintWidth: 51, footprintDepth: 22 },
  'stone-pot': { width: 12, height: 14, footprintWidth: 10, footprintDepth: 7 },
  'stone-barrel': { width: 14, height: 18, footprintWidth: 12, footprintDepth: 8 },
  'volcanic-tree': { width: 56, height: 58, footprintWidth: 16, footprintDepth: 13 },
  'basalt-blocks': { width: 39, height: 25, footprintWidth: 31, footprintDepth: 10 }
} as const;
export type FireLandsPropType = keyof typeof FIRE_LANDS_PROP_TYPES;
export const FIRE_LANDS_PROPS: readonly {
  type: FireLandsPropType; x: number; y: number;
}[] = [
  // Homes and forge share a courtyard; benches face the cleared pedestrian area.
  { type: 'forge', x: 467, y: 598 },
  { type: 'basalt-bench', x: 509, y: 609 },
  { type: 'stone-pot', x: 353, y: 647 },
  { type: 'stone-barrel', x: 560, y: 641 },
  { type: 'stone-pot', x: 449, y: 740 },
  { type: 'volcanic-tree', x: 593, y: 645 },
  { type: 'basalt-blocks', x: 341, y: 686 },
  { type: 'basalt-blocks', x: 610, y: 719 },
  // Equipment at the quarry workshops and supply stop.
  { type: 'forge', x: 1121, y: 826 },
  { type: 'stone-barrel', x: 1054, y: 848 },
  { type: 'stone-barrel', x: 1066, y: 852 },
  { type: 'stone-pot', x: 1159, y: 772 },
  { type: 'basalt-bench', x: 920, y: 758 },
  { type: 'basalt-blocks', x: 931, y: 824 },
  { type: 'basalt-blocks', x: 1041, y: 742 },
  { type: 'volcanic-tree', x: 1168, y: 800 },
  // The watch post and the midpoint refuge.
  { type: 'basalt-bench', x: 1193, y: 490 },
  { type: 'stone-barrel', x: 1211, y: 525 },
  { type: 'stone-pot', x: 1264, y: 511 },
  { type: 'basalt-blocks', x: 997, y: 501 },
  { type: 'basalt-bench', x: 674, y: 350 },
  { type: 'stone-barrel', x: 724, y: 319 },
  { type: 'volcanic-tree', x: 754, y: 327 },
  { type: 'basalt-blocks', x: 766, y: 410 },
  { type: 'basalt-blocks', x: 392, y: 310 },
  { type: 'basalt-blocks', x: 307, y: 274 }
];

function isFireLandsPropFootprint(x: number, y: number): boolean {
  return FIRE_LANDS_PROPS.some(prop => {
    const data = FIRE_LANDS_PROP_TYPES[prop.type];
    return Math.abs(x - prop.x) <= data.footprintWidth / 2
      && y >= prop.y - data.footprintDepth && y <= prop.y;
  });
}


export function isFireLandsHouseFootprint(referenceX: number, referenceY: number): boolean {
  return FIRE_LANDS_HOUSES.some(house => {
    const dx = Math.abs(referenceX - house.x);
    const dy = house.y - referenceY;
    if (dy < 0 || dy > house.footprintDepth) return false;
    // A conservative chamfered footprint follows the lower edge of the art.
    const inset = Math.max(0, 5 - dy, dy - house.footprintDepth + 5);
    return dx <= house.width * 0.46 - inset;
  });
}

/** Fire Lands walkable surfaces, traced against fire-lands-world-01.webp.
 * Coordinate reference: the unchanged illustration at 1400 × 1050, scaled
 * proportionally to its native world size of 4096 × 3072.
 * Only continuous top surfaces and bridge decks are allowed; cliffs, lava,
 * isolated islands and rock footprints are blocked.
 */
type Point = readonly [number, number];
type Polygon = readonly Point[];
export const FIRE_WORLD_WIDTH = 4096;
export const FIRE_WORLD_HEIGHT = 3072;
const REFERENCE_WIDTH = 1400;
const REFERENCE_HEIGHT = 1050;
const WALKABLE: readonly Polygon[] = [
  // sendero de entrada
  [[0,719],[36,727],[57,738],[92,752],[124,758],[164,761],[198,757],[220,758],[233,768],[243,781],[227,792],[225,810],[238,825],[250,850],[275,864],[303,878],[331,896],[351,922],[340,944],[318,958],[298,940],[294,919],[266,901],[244,885],[226,867],[210,868],[190,869],[179,858],[161,860],[147,848],[129,843],[113,830],[92,824],[91,808],[73,799],[55,789],[43,775],[19,765],[0,758]],
  // puente de entrada
  [[219,761],[232,752],[319,707],[331,712],[342,727],[333,741],[245,783],[234,783]],
  // plataforma suroeste
  [[326,713],[307,695],[296,676],[297,653],[315,632],[328,611],[345,597],[363,579],[392,580],[405,558],[426,555],[437,559],[457,565],[480,563],[497,551],[518,568],[536,585],[560,587],[592,599],[616,607],[642,620],[650,641],[637,654],[644,674],[654,689],[636,708],[617,723],[600,741],[572,753],[548,764],[522,773],[493,770],[475,782],[448,778],[420,768],[395,758],[377,740],[356,736],[341,723]],
  // puente sureste
  [[637,674],[650,669],[801,734],[797,747],[787,754],[638,691]],
  // plataforma sureste
  [[786,741],[807,724],[827,715],[848,688],[871,685],[891,674],[904,690],[937,700],[951,681],[973,667],[984,650],[1005,644],[1024,631],[1053,634],[1067,657],[1057,683],[1081,694],[1105,701],[1122,696],[1145,701],[1160,709],[1184,722],[1200,743],[1219,770],[1225,790],[1214,804],[1210,822],[1180,839],[1162,859],[1136,874],[1113,884],[1080,887],[1055,902],[1024,897],[997,910],[969,897],[947,889],[928,875],[900,865],[879,844],[850,829],[828,811],[805,800],[791,779],[775,761]],
  // puente oriental
  [[1020,634],[1025,618],[1044,537],[1055,532],[1068,541],[1054,621],[1051,639]],
  // plataforma oriental
  [[966,436],[988,429],[1012,428],[1033,437],[1050,457],[1068,475],[1089,494],[1110,497],[1129,479],[1150,470],[1174,472],[1192,464],[1215,467],[1235,480],[1260,476],[1284,488],[1291,507],[1278,526],[1252,542],[1230,551],[1201,547],[1176,552],[1154,541],[1134,545],[1107,535],[1081,534],[1066,542],[1040,536],[1024,517],[995,511],[972,500],[953,487],[941,472],[951,449]],
  // puente central este
  [[831,370],[843,365],[978,428],[977,438],[966,445],[827,382]],
  // plataforma central
  [[607,276],[615,264],[641,261],[665,252],[684,253],[704,267],[721,265],[734,272],[751,270],[770,274],[787,288],[808,292],[824,305],[845,313],[843,332],[844,354],[856,370],[840,389],[815,407],[796,413],[784,426],[761,430],[739,425],[721,434],[705,425],[684,419],[660,417],[641,407],[623,395],[614,375],[607,355],[599,338],[598,315],[600,293]],
  // puente noroeste
  [[479,224],[486,222],[608,271],[614,283],[605,292],[596,282],[482,239],[474,232]],
  // Landing above the foreground pillar, then across the painted lava seam.
  [[423,212],[440,205],[459,203],[480,205],[490,214],[485,228],[475,234],[465,236],[457,248],[445,254],[433,255],[419,248],[418,232]],
  // plataforma volcan
  [[142,281],[165,273],[185,267],[203,258],[215,252],[236,258],[264,257],[280,264],[302,257],[320,257],[343,252],[364,259],[384,259],[408,257],[434,248],[450,245],[462,241],[466,250],[464,257],[456,270],[442,287],[428,302],[401,316],[374,324],[353,338],[329,344],[310,336],[289,350],[261,345],[239,339],[219,333],[196,338],[175,328],[153,321],[143,308]],
  // puente nordeste
  [[831,296],[842,289],[1104,220],[1111,231],[1104,239],[843,315]],
  // plataforma del portal
  [[1101,224],[1124,221],[1145,211],[1163,198],[1184,202],[1201,201],[1209,192],[1230,191],[1241,204],[1264,212],[1280,235],[1301,247],[1308,264],[1296,278],[1275,287],[1247,288],[1229,282],[1212,294],[1187,287],[1165,280],[1146,272],[1123,265],[1105,254]],
];
/** Paint-over outlines cut from the original bridge illustration. Their bottom
 * edge sorts in world depth so the traveler goes behind (not over) the pillars. */
export const FIRE_NORTHWEST_BRIDGE_OCCLUDERS = [
  { frontY: 257, outline: [[462,232],[468,229],[480,233],[483,239],[481,251],[476,255],[462,251]] },
  { frontY: 227, outline: [[485,214],[490,209],[497,207],[504,211],[505,217],[500,224],[493,226],[485,224]] },
  { frontY: 297, outline: [[576,277],[583,271],[598,275],[602,278],[599,292],[593,297],[577,291]] },
  { frontY: 270, outline: [[600,260],[607,255],[614,256],[618,261],[617,267],[610,270],[602,267]] }
] as const;

/**
 * Three low basalt steps on top of existing solid terrain. Their exact top
 * silhouettes are also used by the lava scanner; they do not extend walkable
 * ground or cool any visible lava outside the painted stones.
 */
export const FIRE_CAVE_BASALT_STEPS = [
  [[431,254],[436,254],[439,257],[438,262],[437,267],[434,270],[430,270],[428,267],[430,261]],
  [[356,270],[360,272],[361,275],[358,280],[352,281],[346,281],[343,278],[345,274],[352,274]],
  [[342,279],[346,279],[349,283],[349,289],[348,293],[343,294],[341,290],[341,285]],
] as const satisfies readonly Polygon[];

const OBSTACLES: readonly Polygon[] = [
  [[1226,237],[1238,219],[1244,221],[1252,245],[1263,257],[1263,270],[1247,278],[1228,271],[1223,258]],
  [[833,708],[847,691],[858,692],[866,705],[856,717],[842,719]],
  // Bases of the two left pillars. Neither can act as shortcut onto the bridge.
  [[463,233],[471,229],[481,233],[480,240],[474,250],[462,247]],
  [[486,213],[492,208],[502,214],[499,225],[492,229],[486,224]],
  [[576,277],[583,273],[596,276],[600,280],[598,289],[576,286]],
  [[600,261],[610,257],[615,260],[615,270],[604,268]],
  // Solid basalt at the cave's walls; the approach stays clear.
  [[259,261],[267,253],[302,253],[307,266],[294,270],[270,269]],
];

function insidePolygon(x: number, y: number, polygon: Polygon): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Tests the point between the character's feet, not the sprite center. */
export function isFireLandsWalkable(x: number, y: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 ||
      x >= FIRE_WORLD_WIDTH || y >= FIRE_WORLD_HEIGHT) return false;
  const rx = x * REFERENCE_WIDTH / FIRE_WORLD_WIDTH;
  const ry = y * REFERENCE_HEIGHT / FIRE_WORLD_HEIGHT;
  return WALKABLE.some(p => insidePolygon(rx, ry, p))
    && !OBSTACLES.some(p => insidePolygon(rx, ry, p))
    && !isFireLandsHouseFootprint(rx, ry)
    && !isFireLandsPropFootprint(rx, ry);
}

/**
 * A horizontal arrow follows the long axis of the painted northwest deck.
 * Steering stays local to the deck and validates its destination, so this
 * never snaps the character across a rail, a pillar or the approach fissure.
 */
export function fireNorthwestBridgeHorizontalStep(
  x: number, y: number, dx: number
): { x: number; y: number } | undefined {
  const scale = FIRE_LANDS_ART_SCALE;
  const rx = x / scale;
  const centerY = (referenceX: number) => referenceX < 589
    ? 232 + (referenceX - 480) * (37 / 109)
    : 269 + (referenceX - 589) * (10 / 16);
  const laneOffset = y / scale - centerY(rx);
  if (rx < 480 || rx > 605 || Math.abs(laneOffset) > 5.5) return;
  const stride = dx / Math.hypot(1, rx < 589 ? 37 / 109 : 10 / 16);
  const nextX = x + stride;
  const centerAdvance = (centerY(nextX / scale) - centerY(rx)) * scale;
  const nextY = y + centerAdvance - Math.sign(laneOffset) * Math.min(
    Math.abs(laneOffset) * scale, Math.abs(stride) * 0.30
  );
  if (isFireLandsWalkable(nextX, nextY)) return { x: nextX, y: nextY };
}

// Ambient villagers stay inside the populated first platform; they never cross
// a burning seam or enter a guardian's island.
export const FIRE_VILLAGER_NODES = {
  a:[380,655], b:[535,647], c:[450,706], d:[539,730], west:[360,700],
  hub:[465,673], north:[465,615], south:[485,740], east:[600,675],
  northPath:[490,647], court:[500,680], base:[490,710], westCourtyard:[420,650]
} as const;

export type FireVillagerNode = keyof typeof FIRE_VILLAGER_NODES;
export const FIRE_VILLAGER_EDGES: readonly (readonly [FireVillagerNode, FireVillagerNode])[] = [
  ["a","west"], ["a","westCourtyard"], ["westCourtyard","hub"], ["a","hub"],
  ["b","east"], ["east","court"], ["b","court"], ["b","northPath"],
  ["northPath","north"], ["north","hub"], ["hub","northPath"], ["hub","court"],
  ["hub","c"], ["c","d"], ["d","south"], ["south","base"], ["base","court"],
  ["c","base"], ["c","westCourtyard"], ["hub","south"], ["b","south"],
  ["base","northPath"]
];
