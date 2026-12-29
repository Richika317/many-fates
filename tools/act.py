import json,sys,base64,io
from PIL import Image,ImageDraw
d=json.load(open(sys.argv[1]))
D=[]
for r in d:
    for i in range(0,len(r['row']),14): D.append({'name':r['name'],'row':r['row'][i:i+14],'st':r['st'][i:i+14]})
d=D
W=int(sys.argv[3]) if len(sys.argv)>3 else 150; n=max(len(r['row']) for r in d); im=Image.new('RGB',(W*n,(W+12)*len(d)))
for y,r in enumerate(d):
    for x,b in enumerate(r['row']):
        im.paste(Image.open(io.BytesIO(base64.b64decode(b))).convert('RGB').resize((W,W)),(x*W,y*(W+12)+12)); ImageDraw.Draw(im).text((x*W+2,y*(W+12)),(r['name']+' ' if x==0 else '')+r['st'][x],fill=(255,255,0))
im.save(sys.argv[2])
