/** Build the Fire Lands ground-lava collision mask from the unmodified illustration.
 * Run with Node 24: node scripts/scan-fire-lands-lava.mjs [overlay.png]
 */
import { writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { FIRE_LANDS_ART_SCALE as scale, isFireLandsWalkable, FIRE_CAVE_BASALT_STEPS } from '../src/fireLandsNavigation.ts';

const width = 1400;
const height = 1050;
const mapFile = new URL('../public/assets/world/fire-lands-world-01.webp', import.meta.url);
const { data: rgb } = await sharp(mapFile.pathname).resize(width,height).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const walkable = new Uint8Array(width * height);
const core = new Uint8Array(width * height);
const glow = new Uint8Array(width * height);
const lavaExcluded = new Uint8Array(width * height);

// These masks cover timber decks and the illuminated masonry stair, not the
// bare rock at their landings. Golden rails and reflections there are not lava.
const coldArtwork = [
  [[210,758],[223,745],[314,700],[332,708],[345,730],[332,748],[237,790],[225,782]],
  [[632,666],[651,662],[810,730],[805,748],[790,760],[633,696]],
  [[1017,627],[1023,607],[1042,530],[1056,527],[1072,537],[1058,625],[1056,645],[1018,644]],
  [[826,368],[841,358],[986,425],[983,446],[965,451],[822,385]],
  [[476,223],[486,218],[620,268],[617,287],[607,296],[475,241],[470,231]],
  [[824,290],[840,283],[1106,212],[1122,229],[1109,243],[839,320]],
  [[1175,232],[1183,218],[1197,208],[1210,188],[1240,188],[1228,208],[1210,225],[1195,238],[1179,237]],
];
function inPolygon(x,y,points) {
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [xi,yi]=points[i], [xj,yj]=points[j];
    if((yi>y)!==(yj>y) && x<(xj-xi)*(y-yi)/(yj-yi)+xi) inside=!inside;
  }
  return inside;
}

for (let y=0;y<height;y++) {
  for (let x=0;x<width;x++) {
    const i = y * width + x;
    if (!isFireLandsWalkable(x*scale,y*scale)) continue;
    walkable[i] = 1;
    // The sandy entry slope is lit by lava below it but has no open veins.
    if ((x<218 && y>715) || (x<351 && y>792 && x<y*0.68-280)
        || coldArtwork.some(polygon=>inPolygon(x,y,polygon))) {
      lavaExcluded[i]=1;
      continue;
    }
    const [r,g,b] = [rgb[3*i],rgb[3*i+1],rgb[3*i+2]];
    // Distinguish the incandescent orange/red vein, not amber granite
    // reflections or pale golden bridge rails. Slightly less saturated
    // pixels can belong to the same vein, but not seed one by themselves.
    core[i] = Number(r >= 216 && r-g >= 58 && g-b >= 20 && b <= 102 && r-b >= 144);
    glow[i] = Number(r >= 183 && r-g >= 40 && g-b >= 13 && b <= 130 && r-b >= 95);
  }
}

// Remove isolated hot-looking pixels (specks of airborne ash or texture).
const hot = new Uint8Array(width * height);
const seen = new Uint8Array(width * height);
for (let i=0;i<core.length;i++) {
  if (seen[i] || !core[i]) continue;
  const component = [i];
  seen[i] = 1;
  for (let j=0;j<component.length;j++) {
    const p = component[j], x = p%width, y = Math.floor(p/width);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++) {
      if(x+dx<0||x+dx>=width||y+dy<0||y+dy>=height)continue;
      const q=p+dy*width+dx;
      if(core[q]&&!seen[q]){seen[q]=1;component.push(q)}
    }
  }
  if (component.length < 5) continue;
  for (const p of component) {
    const x = p%width, y = Math.floor(p/width);
    for (let dy=-2;dy<=2;dy++) for (let dx=-2;dx<=2;dx++) {
      if(x+dx<0||x+dx>=width||y+dy<0||y+dy>=height)continue;
      const q=p+dy*width+dx;
      if(walkable[q] && !lavaExcluded[q] && ((dx*dx+dy*dy<=2) || glow[q])) hot[q]=1;
    }
  }
}

// Five cold-ground corrections approved by Manel on the exported damage map
// (2026-12-18). Coordinates are in the artwork, NOT the 90px export header.
// Apply only after expanding cores so their shoulders cannot reintroduce damage.
// The five ellipses contain six isolated false-positive components; do not
// remove unrelated terrain or change the scan thresholds.
const reviewedColdSpots = [
  [242,771,31,26], // entry bridge pillar
  [448,628,20,18], // first village, central stone
  [507,572,19,21], // first village, northern stone
  [733,302,17,28], // central platform, small reflection
  [1047,654,32,25], // bottom of vertical bridge, two small reflections
];
for (const [cx,cy,rx,ry] of reviewedColdSpots) {
  for (let y=cy-ry;y<=cy+ry;y++) for (let x=cx-rx;x<=cx+rx;x++) {
    if (((x-cx)/rx)**2+((y-cy)/ry)**2<=1) hot[y*width+x]=0;
  }
}

// The final plateau has three visible basalt steps over local hairline veins.
for (const polygon of FIRE_CAVE_BASALT_STEPS) {
  const x0 = Math.min(...polygon.map(([x]) => x)), x1 = Math.max(...polygon.map(([x]) => x));
  const y0 = Math.min(...polygon.map(([,y]) => y)), y1 = Math.max(...polygon.map(([,y]) => y));
  for (let y=y0; y<=y1; y++) for (let x=x0; x<=x1; x++) {
    if (inPolygon(x,y,polygon)) hot[y*width+x] = 0;
  }
}

// Sorted row run-length spans. The lookup is invariant across renderers.
const rows=[];
for(let y=0;y<height;y++){
  const spans=[];
  let x=0;
  while(x<width){
    if(!hot[y*width+x]){x++;continue}
    const start=x;
    while(x<width&&hot[y*width+x])x++;
    spans.push(start,x);
  }
  if(spans.length)rows.push(`  ${y}: [${spans.join(',')}],`);
}
const sha = createHash('sha256').update(rgb).digest('hex');
await writeFile(new URL('../src/fireLandsLavaMask.ts',import.meta.url),
  `// Generated by scripts/scan-fire-lands-lava.mjs. Do not hand edit.\n// Ranges are [inclusive start, exclusive end] in 1400 × 1050 map art pixels.\n// Art RGB SHA-256: ${sha}\nexport const FIRE_LAVA_MASK: Readonly<Record<number, readonly number[]>> = {\n${rows.join('\n')}\n};\n`);
if(process.argv[2]){
  for(let i=0;i<hot.length;i++){
    if(hot[i]) {rgb[3*i]=23;rgb[3*i+1]=205;rgb[3*i+2]=255}
    if(!walkable[i]){rgb[3*i]*=0.5;rgb[3*i+1]*=0.5;rgb[3*i+2]*=0.5}
  }
  await sharp(rgb,{raw:{width,height,channels:3}}).png().toFile(process.argv[2]);
}
console.log(`Scanned ${width*height} pixels; ${hot.reduce((a,b)=>a+b)} ground-lava pixels in ${rows.length} rows.`);
