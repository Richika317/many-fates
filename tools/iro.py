# 立ち絵と顔の絵の色ちがいを作る。python3 tools/iro.py → img/{cut,fc}_{astral,elfin}_{1,2,3}.webp
# 染め方は ra/iro.js と同じ考え（布の種類を色で見分けて、明るさの差を残して差しかえる）。絵はふちがぼけているので、境目はなだらかに混ぜる
import numpy as np
from PIL import Image
S = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
def band(h, lo, hi, e):  # 色合いが lo〜hi に入っている度合い（360 をまたいでよい）
    c = ((lo + (hi - lo) % 360 / 2) % 360); w = ((hi - lo) % 360) / 2; d = np.abs((h - c + 180) % 360 - 180); return 1 - S(d, w, w + e)
HEX = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)]) / 255
DYE = {'astral': {'cloth': ('#4a3d3f', [('#36426e', 1), ('#ddd7d2', .62), ('#2c4a3f', 1)]), 'red': ('#c42c40', [('#3f97d2', .8), ('#6f48b4', .9), ('#d0702f', .8)])},
       'elfin': {'cloth': ('#70474a', [('#44538c', .9), ('#45404c', .9), ('#bd6c85', .6)]), 'lining': ('#3a3a5c', [('#65324c', 1), ('#7c2236', 1), ('#59407a', 1)]), 'ribbon': ('#4f7a4c', [('#d2a23a', .7), ('#b32f43', .9), ('#4d9fa6', .8)])}}
def parts(ch, h, s, v):
    if ch == 'astral': return {'cloth': (1 - S(v, .50, .62)) * np.maximum(1 - S(s, .29, .38), band(h, 325, 18, 8) * (1 - S(v, .24, .32)) * (1 - S(s, .52, .62))), 'red': band(h, 338, 6, 7) * S(s, .50, .64)}
    return {'cloth': band(h, 332, 13, 7) * S(s, .22, .30) * (1 - S(v, .60, .72)), 'lining': band(h, 222, 262, 8) * S(s, .18, .28) * (1 - S(v, .46, .58)), 'ribbon': band(h, 84, 152, 4) * S(s, .12, .20) * (1 - S(v, .80, .90))}
# 圧縮のざらつきで、点々と染め残るのをならす
def soft(w):
    p = np.pad(w, 1, mode='edge'); m = sum(p[i:i + w.shape[0], j:j + w.shape[1]] * k for i, a in enumerate((1, 2, 1)) for j, k in enumerate((a, a * 2, a))) / 16; return np.clip((m - .5) * 1.6 + .5, 0, 1)
def dye(im, ch, k, keep):
    a = np.asarray(im.convert('RGBA')).astype(float) / 255; c = a[..., :3]; v = c.max(-1); d = v - c.min(-1); s = np.where(v > 0, d / np.maximum(v, 1e-6), 0); r, g, b = c[..., 0], c[..., 1], c[..., 2]; q = np.maximum(d, 1e-6)
    h = np.where(v == r, (g - b) / q, np.where(v == g, 2 + (b - r) / q, 4 + (r - g) / q)) * 60 % 360; L = c @ [.3, .59, .11]; out = c.copy()
    for n, w in parts(ch, h, s, v).items():
        w = np.maximum(w, soft(w))
        ref, T = DYE[ch][n]; to, gain = T[k - 1]; t = HEX(to); u = (1 + (L / (HEX(ref) @ [.3, .59, .11]) - 1) * gain)[..., None]
        lo = t * np.clip(u, 0, 1); hi = t + (1 - t) * (1 - 1 / (1 + np.maximum(u - 1, 0) * .6)) * (t + .25); o = np.where(u <= 1, lo, np.clip(hi, 0, 1)); w = (w * keep)[..., None]; out = out * (1 - w) + o * w
    return Image.fromarray((np.dstack([np.clip(out, 0, 1), a[..., 3]]) * 255 + .5).astype('uint8'), 'RGBA')
# 目と口のまわりは染めない（アストラルの目は服の赤と同じ色）: [左, 上, 右, 下]
FACE = {('cut', 'astral'): (300, 140, 492, 300), ('cut', 'elfin'): (345, 225, 545, 372), ('fc', 'astral'): (44, 52, 108, 108), ('fc', 'elfin'): (42, 46, 116, 98)}
if __name__ == '__main__':
    import sys
    for (kind, ch), box in FACE.items():
        im = Image.open(f'img/{kind}_{ch}.webp'); W, H = im.size; keep = np.ones((H, W))
        if len(sys.argv) > 1: print(kind, ch, im.size, im.mode)
        if box: keep[box[1]:box[3], box[0]:box[2]] = 0
        for k in (1, 2, 3): dye(im, ch, k, keep).convert(im.mode).save(f'img/{kind}_{ch}_{k}.webp', quality=88, method=6)
