import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const root=new URL('../public/assets/world/crocodile-river/',import.meta.url);
const cell=224;
const distinct=new Set();
for(const id of ['tiana','lupe','manel','cintia']){
  const path=fileURLToPath(new URL(`fall-poses-${id}.webp`,root));
  const {width,height,hasAlpha}=await sharp(path).metadata();
  assert.deepEqual([width,height,hasAlpha],[1120,224,true],id);
  for(let i=0;i<5;i++){
    const {data,info}=await sharp(path)
      .extract({left:i*cell,top:0,width:cell,height:cell})
      .ensureAlpha().raw().toBuffer({resolveWithObject:true});
    let pixels=0,left=cell,right=-1,top=cell,bottom=-1;
    for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){
      const alpha=data[(y*info.width+x)*4+3];
      if(alpha<220)continue;
      pixels++;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    const label=`${id} pose ${i}`,w=right-left+1,h=bottom-top+1;
    assert(pixels>4800&&pixels<cell*cell*.8,`${label}: meaningful transparent silhouette`);
    assert(left>=2&&right<cell-2&&top>=2&&bottom<cell-2,`${label}: padding for texture sampling`);
    if(i<2)assert(h>=192,`${label}: large vertical falling silhouette`);
    else assert(bottom>=188&&bottom<=199,`${label}: shared ground anchor`);
    if(i===2)assert(w>2*h,`${label}: naturally horizontal sleeping body`);
    if(i===3)assert(w>1.3*h&&h>109,`${label}: braced torso rising`);
    if(i===4)assert(h>135&&w<200,`${label}: weight on one knee before standing`);
    distinct.add(createHash('sha256').update(data).digest('hex'));
  }
}
assert.equal(distinct.size,20);
for(const file of ['fall-curtain-shore.webp','fall-vertical-chute.webp']){
  const meta=await sharp(fileURLToPath(new URL(file,root))).metadata();
  assert.deepEqual([meta.width,meta.height],[1600,900],file);
}
console.log('Vertical waterfall: painted chute and concealed ledge, four heroes, 20 distinct transparent pose frames with a shared floor anchor.');
