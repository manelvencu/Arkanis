import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { JEWEL_SHARD_ART, shardScaleFor } from '../src/jewelShardArt.ts';

for (const [piece,[filename,x,y,w,h]] of Object.entries(JEWEL_SHARD_ART)) {
  const path = new URL('../public/assets/story/trozo-'+filename+'-arkanis.png',import.meta.url);
  const {data,info} = await sharp(fileURLToPath(path)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert(x >= 0 && y >= 0 && x+w <= info.width && y+h <= info.height);
  let minX=info.width,minY=info.height,maxX=-1,maxY=-1,count=0;
  for(let py=0;py<info.height;py++)for(let px=0;px<info.width;px++){
    if(data[(py*info.width+px)*4+3]<32)continue;
    minX=Math.min(minX,px); minY=Math.min(minY,py);
    maxX=Math.max(maxX,px); maxY=Math.max(maxY,py); count++;
  }
  assert(count > w*h*0.2,piece+' has visible engraved art');
  assert(minX >= x && maxX < x+w && minY >= y && maxY < y+h,piece+' retains the full visible shard');
  assert((maxX-minX+1)/w > 0.92 && (maxY-minY+1)/h > 0.92,piece+' has no large transparent padding');
  assert(Math.abs(Math.max(w,h)*shardScaleFor(piece,452)-452)<1e-8);
}
console.log('Seven jewel originals: full opaque silhouettes, no transparent margins, aspect-safe scale.');
