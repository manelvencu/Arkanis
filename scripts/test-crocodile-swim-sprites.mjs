import assert from 'node:assert/strict';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
for (const name of ['tiana','lupe','manel','cintia']) {
  const file=fileURLToPath(new URL('../public/assets/world/crocodile-river/swim-'+name+'.webp',import.meta.url));
  const {data,info}=await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width,info.height],[576,1536]);
  const frames=new Set();
  for(let row=0;row<8;row++)for(let col=0;col<3;col++){
    const hash=createHash('sha256');let visible=0,clear=0;
    for(let y=0;y<192;y++){
      const off=((row*192+y)*info.width+col*192)*4;
      const line=data.subarray(off,off+192*4);
      hash.update(line);
      for(let x=3;x<line.length;x+=4){
        if(line[x]>=32)visible++;
        else if(line[x]===0)clear++;
      }
    }
    assert(visible>950 && clear>5000,`${name}: frame ${row}/${col} visible and transparent`);
    frames.add(hash.digest('hex'));
  }
  assert.equal(frames.size,24,`${name}: every stroke and heading is distinct`);
}
console.log('River swimmers: 4 transparent sheets, 96 useful and distinct frames.');
