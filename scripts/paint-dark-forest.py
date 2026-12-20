"""Repaint the aligned Bosque Oscuro atlas (Python 3, Pillow, NumPy, Node 24).
Run from repo root: python scripts/paint-dark-forest.py
The game uses the rendered files; it requires no Python runtime.
"""
from pathlib import Path
import json, math, random, subprocess
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageOps

data=json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import * as d from './src/darkForestCourse.ts'; console.log(JSON.stringify(d))"]))
assets=Path('public/assets')
out=assets/'world/dark-forest'
out.mkdir(parents=True,exist_ok=True)
W,H=data['DARK_FOREST_WIDTH'],data['DARK_FOREST_HEIGHT']
# Supersampled enough for painterly sprites; scaled once globally before cropping.
S=.75
w,h=int(W*S),int(H*S)
rng=random.Random(74104)
nrng=np.random.default_rng(550208)
L=Image.Resampling.LANCZOS
B=Image.Resampling.BICUBIC
RGB=lambda n: Image.fromarray(n.astype('uint8'),mode='RGB')
def screen(x): return int(round(x*S))
def upsample(a):
    return np.asarray(Image.fromarray(a.astype('float32')).resize((w,h),B))
def noise(cols,rows):
    return upsample(nrng.uniform(-1,1,(rows,cols)))
def ellipse(draw,point,color,width=None,outline=None):
    if width:
        draw.ellipse(tuple(screen(v) for v in point),fill=color,width=screen(width),outline=outline)
    else:
        draw.ellipse(tuple(screen(v) for v in point),fill=color,outline=outline)

field=np.full((h,w),390,dtype=np.float32)
for trail in data['FOREST_TRAILS']:
    for a,b in zip(trail,trail[1:]):
        x1,y1,r=a['x'],a['y'],a['radius']
        x2,y2,r2=b['x'],b['y'],b['radius']
        margin=max(r,r2)+175
        l=max(0,screen(min(x1,x2)-margin));rr=min(w,screen(max(x1,x2)+margin))
        top=max(0,screen(min(y1,y2)-margin));bottom=min(h,screen(max(y1,y2)+margin))
        xx=np.arange(l,rr,dtype=np.float32)[None,:]/S-x1
        yy=np.arange(top,bottom,dtype=np.float32)[:,None]/S-y1
        vx,vy=x2-x1,y2-y1
        u=np.minimum(1,np.maximum(0,(xx*vx+yy*vy)/(vx*vx+vy*vy)))
        distance=np.sqrt((xx-u*vx)**2+(yy-u*vy)**2)-r-u*(r2-r)
        fn=field[top:bottom,l:rr]
        np.minimum(fn,distance,out=fn)
def terrain(x,y): return float(field[max(0,min(h-1,screen(y))),max(0,min(w-1,screen(x)))])
def table_texture(name,width,flip=False):
    a=Image.open(assets/'environment'/name).convert('L').resize((width,width),L)
    raw=np.asarray(a,dtype='float32')
    if flip:
        raw=np.concatenate((raw,np.flip(raw,1)),axis=1)
        raw=np.concatenate((raw,np.flip(raw,0)),axis=0)
    return np.tile(raw,(math.ceil(h/raw.shape[0]),math.ceil(w/raw.shape[1])))[:h,:w]
n=(noise(25,19)*10+noise(72,52)*3+noise(215,160)*1.5).astype('float32')
grass=table_texture('grass-tile-01.png',224,True)
dirt=table_texture('dirt-ground-01.png',227,True)
edge=np.clip((8-field+noise(128,97)*6+noise(43,41)*6)/29,0,1)
mid=np.clip(-field/68,0,1)
gr=(grass-grass.mean())*.23
dt=(dirt-dirt.mean())*.32
x,y=np.arange(w,dtype=np.float32)[None,:]/S,np.arange(h,dtype=np.float32)[:,None]/S
pool=data['FOREST_SWAMP_POND']
angle=np.arctan2(y-pool['y'],x-pool['x'])
wd=np.sqrt(((x-pool['x'])/pool['rx'])**2+((y-pool['y'])/pool['ry'])**2)+noise(33,26)*.049+np.sin(angle*5-.7)*.043+np.cos(angle*3)*.035
bog=np.clip((1.019-wd)/.065,0,1)*(1-edge)
bank=np.clip((1.075-wd)/.055,0,1)*(1-bog)*(1-edge)
rip=np.sin(y*.14+noise(29,15)*5)*np.clip((noise(32,26)+.2)*.7,.1,.7)
patch=np.zeros_like(n)
for q in data['FOREST_QUICKSAND']:
    patch=np.maximum(patch,np.clip((q['radius']+16-np.sqrt((x-q['x'])**2+(y-q['y'])**2)+noise(113,81)*3)/30,0,1))
back=[]
for grass_c,dirt_c,mud_c,water_c in [(44,104,75,27),(61,87,64,61),(44,61,45,56)]:
    ground=(grass_c+gr+n*.87)*(1-edge)+(dirt_c+mid*11+dt+n*.54)*edge
    ground=ground*(1-bank*.55)+(52+gr+n)*bank*.55
    ground=ground*(1-bog)+(water_c+n*.29+rip*5)*bog
    ground=ground*(1-patch)+(mud_c+n*.33+4*np.sin(y*.28+x*.019))*patch
    back.append(np.clip(ground,0,255))
canvas=RGB(np.stack(back,axis=2)).convert('RGBA')
del back,gr,dt,grass,dirt,rip,n,mid,edge,patch,wd,bank,bog,x,y,angle

ground=ImageDraw.Draw(canvas,'RGBA')
# Fine fallen leaves and worn wayfinding stones in the wheel tracks.
for _ in range(5000):
    x=rng.randint(10,W-10); y=rng.randint(10,H-10); d=terrain(x,y)
    if -78<d<25:
        q=rng.randrange(4)
        width=rng.uniform(1,5); height=width*.66
        c=[(47,44,31,158),(150,126,77,145),(100,102,57,152),(150,103,63,120)][q]
        ellipse(ground,(x-width,y-height,x+width,y+height),c)
        if q==1 and width>3:
            ground.line((screen(x-width*.6),screen(y-1),screen(x+width*.2),screen(y-2)),fill=(176,147,94,105))
# Bog ripples, duckweed and reeds; stepping rocks are dynamic game sprites.
for _ in range(155):
    x=rng.uniform(1810,2580);y=rng.uniform(2043,2610)
    if terrain(x,y)>15 and ((x-2200)/405)**2+((y-2322)/300)**2<1:
        s=rng.uniform(5,35)
        ground.arc(tuple(screen(v) for v in (x-s,y-s*.21,x+s,y+s*.21)),3,170,fill=(100,151,134,rng.randint(37,130)),width=rng.choice([1,1,2]))
        if rng.random()<.17:
            ellipse(ground,(x-4,y-2,x+7,y+3),(87,109,66,201))
for _ in range(110):
    a=rng.uniform(0,math.tau);r=rng.uniform(.88,1.05);x=2200+math.cos(a)*400*r;y=2322+math.sin(a)*298*r
    if terrain(x,y)<15: continue
    for i in range(3):
        q=x+i*3;v=rng.uniform(9,24)
        ground.line((screen(q),screen(y),screen(q+rng.uniform(-7,7)),screen(y-v)),fill=(74,105+rng.randint(-8,7),59,210),width=rng.choice([1,2,2]))
# Worn partly-buried stones by each side entrance.
for c in [*data['FOREST_CAVES'],data['FOREST_FINAL_GATE']]:
    for k in range(6):
        x=c['x']+rng.uniform(-63,63); y=c['y']+rng.uniform(-1,49)
        r=rng.uniform(4,17)
        ellipse(ground,(x-r,y-r*.53,x+r,y+r*.53),(117,106,82,167))
        ground.arc(tuple(screen(v) for v in (x-r,y-r*.53,x+r,y+r*.53)),194,330,fill=(175,156,111,144))

def open_asset(path):
    im=Image.open(assets/path).convert('RGBA')
    return im.crop(im.getbbox())

natural={
    'tree':open_asset('environment/tree-large-01.png'),
    'bush':open_asset('environment/bush-small-01.png'),
    'rock':open_asset('environment/rock-small-01.png'),
    'step':open_asset('world/lost-island/step.webp'),
    'log':open_asset('world/lost-island/fallen-ceiba.webp'),
    'plant':open_asset('world/lost-island/plant-closed.webp')
}
def retone(im,brightness=.76,saturation=.68):
    alpha=im.getchannel('A')
    im=ImageEnhance.Color(im.convert('RGB')).enhance(saturation)
    im=ImageEnhance.Brightness(im).enhance(brightness)
    im=Image.blend(im,Image.new('RGB',im.size,(26,49,44)),.14)
    im.putalpha(alpha)
    return im
cache={}
def stamp(kind,x,y,width,tone=0,flip=False,rotation=0,shadow=True):
    size=max(3,round(width*S/5)*5)
    key=(kind,size,tone,flip,rotation)
    if key not in cache:
        src=natural[kind]
        im=src.resize((size,round(src.height*size/src.width)),L)
        im=retone(im,[.73,.63,.85,.53][tone],[.71,.66,.82,.62][tone])
        if flip: im=ImageOps.mirror(im)
        if rotation: im=im.rotate(rotation,resample=B,expand=True)
        cache[key]=im
    im=cache[key]
    px,py=screen(x)-im.width//2,screen(y)-im.height
    if shadow:
        ground.ellipse((screen(x-width*.30),screen(y-8),screen(x+width*.33),screen(y+12)),fill=(19,24,17,101))
    canvas.alpha_composite(im,(px,py))

# Plant clusters grow near trail sides but never occupy the traversable core.
occupied=[*data['FOREST_CAVES'],data['FOREST_FINAL_GATE'],*data['FOREST_SWAMP_BANKS'],*data['FOREST_MONKEYS']]
def reserved(x,y,r):
    return any(math.hypot(x-p['x'],y-p['y'])<r for p in occupied)
foliage=[]
for row,y0 in enumerate(range(55,H,153)):
    for x0 in range(35,W,151):
        x=x0+rng.uniform(-69,69);y=y0+rng.uniform(-60,72);sw=rng.uniform(112,238)
        if terrain(x,y)<24 or reserved(x,y,102): continue
        if ((x-2200)/427)**2+((y-2312)/325)**2<1: continue
        if min(terrain(x-sw*.28,y-sw*.52),terrain(x+sw*.28,y-sw*.52),terrain(x,y-sw*.75))<-12: continue
        foliage.append((x,y,sw,rng.choice([0,0,1,1,2,3]),rng.random()<.52))
for x,y,width,tone,flip in sorted(foliage,key=lambda p:p[1]):
    stamp('tree',x,y,width,tone,flip,rng.choice([0,0,0,6,-6]))
for _ in range(1600):
    x=rng.randint(30,W-30);y=rng.randint(30,H-30);d=terrain(x,y)
    if not 6<d<105 or reserved(x,y,60):continue
    if ((x-2200)/424)**2+((y-2322)/319)**2<1:continue
    z=rng.uniform(38,102)
    kind=rng.choices(['bush','rock','plant','log'],[65,22,10,3])[0]
    stamp(kind,x,y,z,rng.choice([0,1,2]),rng.random()<.5,rng.choice([0,0,0,9,-9]))
# Ruined arch mouths are bespoke combinations of painted stone, moss and
# hand-drawn gate shapes, anchored to their world-space interaction positions.
def arch(x,y,width,index):
    width=width*.94
    height=width*.70
    q1=x-width*.5; q2=x+width*.5
    ellipse(ground,(x-width*.56,y-19,x+width*.62,y+25),(36,38,27,180))
    sides=[(-.57,.14,.46),(-.49,.42,.50),(-.28,.63,.59),(.02,.91,.64),(.33,.63,.55),(.56,.48,.54),(.48,.12,.43)]
    for i,(dx,dy,sw) in enumerate(sides):
        stamp('rock',x+dx*width,y-dy*height,width*sw,1+(i%3==index%3),i%2==0,[-10,0,9][i%3],False)
    mouth=[(-.29,.0),(-.27,.39),(-.21,.56),(-.11,.69),(0,.74),(.10,.71),(.19,.62),(.27,.44),(.31,.15),(.29,.0)]
    coords=[(screen(x+dx*width),screen(y-dy*height)) for dx,dy in mouth]
    ground.polygon(coords,fill=(14,23,22,255))
    ground.line(coords[:-1],fill=(77,91,66,255),width=max(2,screen(width*.032)))
    ground.line(coords[1:7],fill=(116,120,85,200),width=max(2,screen(width*.017)))
    ground.line((screen(x-width*.29),screen(y),screen(x+width*.29),screen(y)),fill=(133,113,80,240),width=screen(3))
    for side in (-1,1):
        stamp('rock',x+side*width*.43,y+8,width*.40,0,side==1,side*7,False)
        stamp('bush',x+side*width*.61,y+14,width*.29,0,side==-1,0,False)
    # A thin vertical glimmer makes the entrance read at the lantern edge.
    for j in range(12):
        z=rng.randint(1,3)
        xx=x+rng.uniform(-width*.22,width*.22); yy=y+rng.uniform(-height*.58,-height*.13)
        ellipse(ground,(xx-z,yy-z,xx+z,yy+z),(128,140,83,rng.randint(65,145)))

for i,c in enumerate(data['FOREST_CAVES']):arch(c['x'],c['y'],177,i)
gate=data['FOREST_FINAL_GATE'];arch(gate['x'],gate['y'],333,2)
for x,y,size in [(3265,400,73),(3320,369,64),(3470,302,90),(3590,241,140),(3735,208,128),(3795,240,92),
                 (600,2040,82),(1040,1085,76),(3859,1010,67),(4018,1830,93)]:
    stamp('rock',x,y,size,1, x%2==0,-9,False)

# Atlas edge positions match exactly; crop only after global resampling.
world=canvas.convert('RGB').resize((W,H),L)
for tile in data['FOREST_BACKGROUND_TILES']:
    x,y=tile['x'],tile['y']
    im=world.crop((x,y,x+W//2,y+H//2))
    dest=Path('public')/tile['path'].lstrip('./')
    for quality in (64,54,46,39,34,29,25):
        im.save(dest,format='WEBP',quality=quality,method=5)
        if dest.stat().st_size<=181000:break
    print(dest,im.size,round(dest.stat().st_size/1024),'KiB',quality)
world.resize((1088,800),L).save('/tmp/arkanis-dark-forest-overview.jpg',quality=85)
