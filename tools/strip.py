# tools/strip.mjs が出した連続コマを 1 枚の画像に並べる
import json, sys, base64, io
from PIL import Image, ImageDraw
src, out = sys.argv[1], sys.argv[2]
rows = json.load(open(src)); W, H = 130, 140; cols = max(len(r['row']) for r in rows)
S = Image.new('RGB', (cols * W, len(rows) * H), (20, 20, 30))
for y, r in enumerate(rows):
    for x, b in enumerate(r['row']):
        S.paste(Image.open(io.BytesIO(base64.b64decode(b))).convert('RGB').resize((W, H)), (x * W, y * H))
    ImageDraw.Draw(S).text((4, y * H + 2), r['name'], fill=(255, 255, 0))
S.save(out); print(out, S.size)
