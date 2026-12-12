"""Draws the home-screen icons (icon-180/192/512.png) from the Puddo sprite. Run: python3 make_icons.py"""
import pathlib, re
from PIL import Image, ImageDraw
here = pathlib.Path(__file__).parent
js = (here / "src" / "sprites.js").read_text()
block = js[js.index("puddo:"):js.index("sprout:")]
adult = re.findall(r'"([.obswacem]+)"', block[block.index("adult:"):])
SHELL, DOT, LCD, INK = (255,143,183), (255,209,227), (207,232,196), (31,51,36)
COL = {"o":INK,"b":(244,154,193),"s":(214,118,160),"w":(255,255,255),"c":(255,143,163),"e":INK,"m":(244,154,193)}
def icon(size):
    s = 512; im = Image.new("RGB", (s, s), SHELL); d = ImageDraw.Draw(im)
    for y in range(0, s, 64):
        for x in range(0, s, 64):
            d.rectangle([x+12, y+12, x+24, y+24], fill=DOT); d.rectangle([x+44, y+44, x+56, y+56], fill=DOT)
    d.rounded_rectangle([56, 72, 456, 440], 48, fill=INK)
    d.rounded_rectangle([80, 96, 432, 416], 24, fill=LCD)
    px = 20; w = len(adult[0]); h = len(adult); x0 = 256 - w*px//2; y0 = 256 - h*px//2 + 10
    for y, row in enumerate(adult):
        for x, c in enumerate(row):
            if c == ".": continue
            col = COL[c]
            if c == "m": col = COL["b"]
            d.rectangle([x0+x*px, y0+y*px, x0+x*px+px-2, y0+y*px+px-2], fill=col)
    # smile under the mouth anchor
    my = next(i for i, r in enumerate(adult) if "m" in r); mx = adult[my].index("m")
    for dx, dy in ((-1,0),(1,0),(0,1)):
        X, Y = x0+(mx+dx)*px, y0+(my+dy)*px; d.rectangle([X, Y, X+px-2, Y+px-2], fill=INK)
    return im.resize((size, size), Image.LANCZOS)
for n in (180, 192, 512): icon(n).save(here.parent / f"icon-{n}.png")
print("icons written")
