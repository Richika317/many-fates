import json,sys,base64,io
from PIL import Image,ImageDraw
d=json.load(open(sys.argv[1])); W,H=int(sys.argv[3]) if len(sys.argv)>3 else 400,0; H=W*3//4
n=max(len(r['row']) for r in d); im=Image.new('RGB',(W*n,H*len(d)))
for y,r in enumerate(d):
    for x,b in enumerate(r['row']): im.paste(Image.open(io.BytesIO(base64.b64decode(b))).convert('RGB').resize((W,H)),(x*W,y*H))
    ImageDraw.Draw(im).text((4,y*H+4),r['name'],fill=(255,255,0))
im.save(sys.argv[2])
