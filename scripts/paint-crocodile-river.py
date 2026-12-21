"""Generate the twenty aligned river backdrop tiles from authored course geometry.
Run from the root with Node 24, Python 3, Pillow, and NumPy.
"""
from pathlib import Path
import math, json, random, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps

data=json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import * as d from './src/crocodileRiverCourse.ts'; "
    "console.log(JSON.stringify({...d,rows:Array.from({length:d.RIVER_HEIGHT},(_,y)=>d.riverChannelAt(y))}));"]))
W,H=data['RIVER_WIDTH'],data['RIVER_HEIGHT']
asset_dir=Path('public/assets')
out=asset_dir/'world/crocodile-river'
out.mkdir(parents=True,exist_ok=True)
rng=random.Random(920318)
pr=np.random.default_rng(92184)
L=Image.Resampling.LANCZOS
B=Image.Resampling.BICUBIC
def noise(n,m):
    src=pr.uniform(-1,1,(m,n)).astype('float32')
    return np.asarray(Image.fromarray(src).resize((W,H),B))
y=np.arange(H,dtype='float32')[:,None]
x=np.arange(W,dtype='float32')[None,:]
left=np.array([a['left'] for a in data['rows']],dtype='float32')[:,None]
right=np.array([a['right'] for a in data['rows']],dtype='float32')[:,None]
center=(right+left)*.5
dist=np.minimum(x-left,right-x)
wet=np.clip(.53+dist/5,0,1)
shallow=np.clip((54-dist+noise(24,151)*5)/74,0,1)
harmonics=noise(12,61)*12+noise(27,128)*5+noise(77,339)*2.5
speckle=noise(182,932)
bank=np.zeros((H,W),dtype='float32')
for b in data['RIVER_BANKS']:
    radius=np.sqrt(((x-b['x'])/b['rx'])**2+((y-b['y'])/b['ry'])**2)
    bank=np.maximum(bank,np.clip((1.008-radius)/.054,0,1))
treefloor=np.clip((-dist+10)/87,0,1)
near=np.clip((14-np.abs(dist))/23,0,1)
rapid=np.zeros_like(y)
for zone in data['RIVER_RAPIDS']:
    phase=np.clip((y-zone['from'])/(zone['to']-zone['from']),0,1)
    rapid=np.maximum(rapid,np.maximum(np.sin(np.pi*phase),0)**.7)
fall_y=data["RIVER_FINISH_Y"]
drop=np.clip((y-(fall_y-158))/192,0,1)
aqueous=noise(47,113)*5+np.sin((x-center)*.032+np.sin(y*.025)*.8+y*.023)*2.7
ripple=np.clip((np.sin((x-center)*.19+np.sin(y*.062)*.62+np.sin(y*.018)*1.3)+.2)*.8,0,1)
bed=Image.open(asset_dir/'environment/grass-tile-01.png').convert('L').resize((210,210),L)
texture=np.asarray(bed,dtype='float32')
texture=np.concatenate((texture,np.flip(texture,1)),axis=1)
texture=np.concatenate((texture,np.flip(texture,0)),axis=0)
texture=np.tile(texture,(math.ceil(H/420),math.ceil(W/420)))[:H,:W]
grain=(texture-texture.mean())*.20
# Gentle lighting changes mark the jungle, gorge, deep pools and floodway.
gorge=np.clip(1-np.abs(y-4300)/1350,0,1)
pools=np.clip(1-np.abs(y-6600)/1550,0,1)
flood=np.clip((y-8100)/1500,0,1)
planes=[]
for woody,mud,sand,deep,shelf,foam in [(43,79,157,24,71,81),(64,78,138,88,131,164),(38,50,82,82,109,158)]:
    ground=(woody+grain+harmonics*.68)*treefloor+(mud+harmonics*.56+grain)*(1-treefloor)
    ground=ground*(1-near*.32)+(mud+13+harmonics*.77)*near*.32
    ground=ground*(1-.18*gorge)+gorge*(mud+16)*.14
    water=deep*(1-shallow)+shelf*shallow+aqueous+speckle*1.7
    water=water*(1-.19*pools-.12*gorge)+flood*(shelf+20)*.09
    white=ripple*(rapid*.36+drop*.60)
    water=water*(1-white)+foam*white
    mix=(ground*(1-wet)+water*wet)*(1-bank)+(sand+harmonics*.8+grain)*bank
    planes.append(np.clip(mix,0,255).astype('uint8'))
canvas=Image.fromarray(np.stack(planes,axis=2),'RGB').convert('RGBA')
del planes,texture,grain,ripple,aqueous,dist,rapid,wet,near,harmonics,bank,shallow,speckle,treefloor,drop
marks=Image.new('RGBA',(W,H))
brush=ImageDraw.Draw(marks)

def channel(j):
    j=max(0,min(H-1,int(j)))
    return data['rows'][j]
def in_dry_bank(a,b,padding=1):
    return any(((a-v['x'])/(v['rx']*padding))**2+((b-v['y'])/(v['ry']*padding))**2<1 for v in data['RIVER_BANKS'])
def line(points,color,width=1):brush.line(points,fill=color,width=width)
for _ in range(round(3100*H/5400)):
    yy=rng.randrange(5,H-5); ch=channel(yy)
    xx=rng.uniform(ch['left']+2,ch['right']-2)
    if in_dry_bank(xx,yy): continue
    inrapid=any(z['from']<yy<z['to'] for z in data['RIVER_RAPIDS'])
    isfall=yy>fall_y-118
    size=rng.uniform(3,14 if inrapid else 9)
    length=rng.uniform(22,72 if isfall else 53 if inrapid else 23)
    alpha=rng.randint(22,102) if inrapid or isfall else rng.randint(8,28)
    vx=(channel(yy+18)['center']-channel(yy-18)['center'])*.5
    light=(211,238,204,alpha) if inrapid or isfall else (156,206,173,alpha)
    if inrapid or isfall:
        # Long streaks indicate a strong change in flow before the rush.
        line([(xx-size*.2,yy-length*.55),(xx,yy),(xx+vx,yy+length*.42)],light,rng.choice([1,1,2,2]))
        if rng.random()<.14:
            brush.ellipse((xx-2,yy-2,xx+2,yy+2),fill=(234,247,218,min(255,alpha+65)))
    else:
        brush.arc((xx-size,yy-size*.31,xx+size,yy+size*.31),190,345,fill=light,width=1)

# Fringes of reeds and lit wet stones firmly indicate the bank.
for j in range(30,H-30,11):
    for side in (-1,1):
        ch=channel(j); xx=ch['left'] if side<0 else ch['right']
        a=xx+rng.uniform(-7,9)*side; b=j+rng.uniform(-5,5)
        if in_dry_bank(a,b,.98):continue
        for k in range(rng.randrange(1,5)):
            zz=a+rng.uniform(-10,10); rad=rng.uniform(1,4); yy=b+rng.uniform(-4,4)
            brush.ellipse((zz-rad,yy-rad*.56,zz+rad,yy+rad*.56),fill=(81,99,66,rng.randint(68,200)))
        if rng.random()<(.48 if j<2950 else .19 if j<5250 else .28):
            for k in range(3):
                zz=a+rng.uniform(-8,8);stem=rng.uniform(8,23)
                line([(zz,b),(zz+rng.uniform(-8,7),b-stem)],(147,154,75,rng.randint(102,211)),rng.choice([1,1,2]))
# Pebbles in dry pullouts, no painted objectives or decorative trails elsewhere.
for b in data['RIVER_BANKS']:
    for k in range(150):
        dx=rng.uniform(-1,1);dy=rng.uniform(-1,1)
        if dx*dx+dy*dy>.95:continue
        x1=b['x']+b['rx']*dx;y1=b['y']+b['ry']*dy;s=rng.uniform(1,6)
        brush.ellipse((x1-s,y1-s*.59,x1+s,y1+s*.59),fill=rng.choice([(116,95,57,131),(201,173,106,144),(149,128,80,109)]))
canvas.alpha_composite(marks)
del marks,brush
def read_asset(f):
    im=Image.open(asset_dir/f).convert('RGBA')
    return im.crop(im.getbbox())
spr={
    'tree':read_asset('environment/tree-large-01.png'),
    'palm':read_asset('world/emerald-shore/palm.webp'),
    'palmnotch':read_asset('world/emerald-shore/palm-notched.webp'),
    'bush':read_asset('environment/bush-small-01.png'),
    'rock':read_asset('environment/rock-small-01.png'),
    'roots':read_asset('world/lost-island/fallen-ceiba.webp'),
}
cache={}
def stamp(kind,x1,y1,w,tone=0,flip=False,rotation=0,height=None):
    w=max(5,int(w//4*4))
    key=kind,w,tone,flip,rotation,height
    if key not in cache:
        asset=spr[kind];h1=height or round(asset.height*w/asset.width)
        im=asset.resize((w,h1),L)
        alpha=im.getchannel('A')
        pic=ImageEnhance.Color(im.convert('RGB')).enhance([.79,.65,.88,.69][tone])
        pic=ImageEnhance.Brightness(pic).enhance([.78,.57,.97,.68][tone])
        pic=Image.blend(pic,Image.new('RGB',im.size,(26,52,43)),.12)
        pic.putalpha(alpha)
        if flip:pic=ImageOps.mirror(pic)
        if rotation:pic=pic.rotate(rotation,resample=B,expand=True)
        cache[key]=pic
    im=cache[key]
    canvas.alpha_composite(im,(int(x1-im.width*.5),int(y1-im.height)))
# Anchor trees well outside the collision line. Canopies overlap the banks,
# not the swimming corridor or the playable parts of shelter pockets.
tree_jobs=[]
for row,j in enumerate(range(66,H+120,106)):
    ch=channel(j)
    for side in (-1,1):
        boundary=ch['left'] if side<0 else ch['right']
        for n in range(3):
            yy=j+rng.uniform(-29,42);base=boundary+side*(45+n*75+rng.uniform(-24,17))
            width=rng.uniform(77,166) if n==0 else rng.uniform(94,206)
            if not -45<base<W+45 or in_dry_bank(base,yy,1.19):continue
            base2=channel(yy-width*.42)['left' if side<0 else 'right']
            if side*(base-base2)<width*.28:continue
            species=rng.choice(['tree','tree','tree','palm','palmnotch'])
            tree_jobs.append((yy,species,base,width,rng.choice([0,0,1,2,3]),rng.random()<.55))
for yy,kind,xx,width,tone,flip in sorted(tree_jobs):stamp(kind,xx,yy,width,tone,flip,rng.choice([0,0,-8,8]))

for j in range(48,H,31):
    ch=channel(j)
    for side in (-1,1):
        if rng.random()<.19:continue
        a=ch['left'] if side<0 else ch['right']
        xx=a+side*rng.uniform(13,54);yy=j+rng.uniform(-21,21)
        if in_dry_bank(xx,yy,.98): continue
        ii=channel(yy-32)['left' if side<0 else 'right']
        if (xx-ii)*side<5:continue
        kind=rng.choices(['bush','rock','roots'],[60,30,10])[0]
        stamp(kind,xx,yy,rng.uniform(38,101),rng.choice([0,1,2]),side==1,rng.choice([-14,-8,0,8]))
# Replayable coastal landmarks at the outside of each clearing.
for i,b in enumerate(data['RIVER_BANKS']):
    side=-1 if b['x']<b['water']['x'] else 1
    xx=b['x']+side*(b['rx']+18);yy=b['y']-18
    stamp(['tree','rock','rock','tree','roots'][i%5],xx,yy,[200,129,152,132,150][i%5],0,side==1)
    for k in range(5):
        xd=b['x']+side*(b['rx']*.78+rng.uniform(-12,11))
        stamp('bush',xd,b['y']-b['ry']*.64+k*42,48,1,side==1)
# Boulders match the oval footprint: the actual blocking bases sit in water.
ripples=Image.new('RGBA',(W,H))
rd=ImageDraw.Draw(ripples)
for r in data['RIVER_ROCKS']:
    xx,yy,rx,ry=r['x'],r['y'],r['rx'],r['ry']
    for k in range(3):
        w1=rx+4+5*k; h1=ry*.72+4+5*k
        rd.arc((xx-w1,yy-h1*.25,xx+w1,yy+h1),4,170,fill=(178,218,191,110-24*k),width=2)
canvas.alpha_composite(ripples)
for i,r in enumerate(data['RIVER_ROCKS']):
    xx,yy,rx,ry=r['x'],r['y'],r['rx'],r['ry']
    stamp('rock',xx,yy+ry*.80,rx*2.35,i%3,i%2==0,[-10,-4,7][i%3],height=round(ry*2.1))
# Caves and the waterfall scene need a memorable visual edge; no false land
# is painted here. The glowing rapids reflect the pale mineral in the gorge.
falls=Image.new('RGBA',(W,H)); f=ImageDraw.Draw(falls)
for j in range(fall_y-168,H):
    ch=channel(j);edge=min(1,(j-(fall_y-168))/125)
    for side in (-1,1):
        xx=ch['left'] if side<0 else ch['right']
        f.line((xx, j,xx+side*(35+j%5),j),fill=(69,80,68,round(edge*155)),width=1)
l=data['RIVER_FINISH_Y']; ch=channel(l)
for _ in range(118):
    xx=rng.uniform(ch['left']+13,ch['right']-13)
    curve=l+28*math.cos((xx-ch['center'])/121)
    yy=curve+rng.uniform(-22,19)
    rr=rng.uniform(3,11)
    f.ellipse((xx-rr,yy-rr*.56,xx+rr,yy+rr*.45),fill=(224,243,216,rng.randint(32,135)))
    if rng.random()<.3:
        f.line((xx,yy,xx+rng.uniform(-7,7),yy+rng.uniform(17,140)),fill=(209,236,215,rng.randint(35,137)),width=2)
canvas.alpha_composite(falls)
world=canvas.convert('RGB')
for tile in data['RIVER_BACKGROUND_TILES']:
    tile_height=data['RIVER_TILE_HEIGHT']
    fragment=world.crop((tile['x'],tile['y'],tile['x']+W,tile['y']+tile_height))
    p=Path('public')/tile['path'].lstrip('./')
    for quality in (82,76,68,60,54,46):
        fragment.save(p,'WEBP',method=4,quality=quality)
        if p.stat().st_size<=92000:break
    print(p,fragment.size,round(p.stat().st_size/1024),'KiB',quality)
thumb=Image.new('RGB',(960,675))
for section in range(4):
    fragment=world.crop((0,section*H//4,W,(section+1)*H//4)).resize((240,675),L)
    thumb.paste(fragment,(section*240,0))
thumb.save('/tmp/arkanis-crocodile-river-overview.jpg',quality=90)
