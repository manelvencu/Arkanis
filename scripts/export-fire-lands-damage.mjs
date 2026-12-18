/** Export the installed terrain damage mask over its original art (no gameplay changes).
 * Node 24: node scripts/export-fire-lands-damage.mjs /tmp/fire-lands-damage.png
 */
import sharp from 'sharp';
import { FIRE_LAVA_MASK } from '../src/fireLandsLavaMask.ts';

const width=1400, height=1050;
const mapFile=new URL('../public/assets/world/fire-lands-world-01.webp',import.meta.url);
const mask=Buffer.alloc(width*height*4);
let cells=0;
for (const [row,spans] of Object.entries(FIRE_LAVA_MASK)) {
  const y=Number(row);
  for(let i=0;i<spans.length;i+=2) for(let x=spans[i];x<spans[i+1];x++) {
    mask.set([255,24,164,205], (y*width+x)*4);
    cells++;
  }
}
const art=await sharp(mapFile.pathname).resize(width,height)
  .composite([{input:mask,raw:{width,height,channels:4}}]).png().toBuffer();
const header=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="90">
  <rect x="0" y="0" width="1400" height="90" fill="#211821"/>
  <text x="34" y="40" fill="#fff1d2" font-family="sans-serif" font-size="29" font-weight="bold">Tierras del Fuego · mapa de daño del suelo</text>
  <rect x="34" y="58" width="15" height="15" rx="3" fill="#ff18a4"/>
  <text x="60" y="71" fill="#fff1d2" font-family="sans-serif" font-size="17">Magenta: zona que quema al pisarla sin loseta. Los golpes de los guardianes no aparecen en este mapa.</text>
</svg>`);
const out=process.argv[2] || '/tmp/arkanis-mapa-dano.png';
await sharp({create:{width,height:height+90,channels:3,background:'#211821'}})
  .composite([{input:art,left:0,top:90},{input:header,left:0,top:0}]).png().toFile(out);
console.log(`${out}: ${cells} cells from the installed mask.`);
