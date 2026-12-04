# Bakes res/img/regions/<scene>.png from res/img/scenes/<scene>.jpg: the blank paper turns transparent, so on the saga
# map each chapter's painted motifs float over the map's own landscape. Run: python scripts/region-art.py [preview.png]
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "res/img/scenes"
OUT = ROOT / "res/img/regions"
# A pixel this far (max channel) from the paper colour is fully opaque; nearer ones fade out from KEY_FROM.
KEY_FROM, KEY_TO = 8, 46
# Per scene: (KEY_FROM, KEY_TO, colour gain) for the pale paintings, so their motifs stand as strong as the others'.
PALE = {
    "ch01-spring-village": (KEY_FROM, 30, 1.8),
    "ch05-bamboo": (KEY_FROM, 30, 1.8),
    "ch11-dawn-camp": (5, 24, 1),
}
# Rows at the very top and bottom fade in, so two chapters' bands never meet on a hard line.
EDGE = 60
COLORS = 128


def paper(im: Image.Image) -> tuple[int, int, int]:
    w, h = im.size
    middle = im.crop((w // 4, int(h * 0.42), w * 3 // 4, int(h * 0.5))).resize((1, 1), Image.Resampling.BOX)
    return middle.getpixel((0, 0))


def bake(path: Path) -> Image.Image:
    key_from, key_to, gain = PALE.get(path.stem, (KEY_FROM, KEY_TO, 1))
    im = Image.open(path).convert("RGB")
    base = paper(im)
    diff = ImageChops.difference(im, Image.new("RGB", im.size, base))
    far = ImageChops.lighter(ImageChops.lighter(*diff.split()[:2]), diff.split()[2])
    alpha = far.point(lambda d: max(0, min(255, (d - key_from) * 255 // (key_to - key_from))))
    alpha = alpha.filter(ImageFilter.GaussianBlur(1.5))
    if gain != 1:
        # A pale painting sits too close to the map's own colours.
        bands = zip(im.split(), base)
        im = Image.merge("RGB", [ch.point(lambda v, p=p: max(0, min(255, round(p + (v - p) * gain)))) for ch, p in bands])
    w, h = im.size
    edge = Image.new("L", (1, h))
    for y in range(h):
        edge.putpixel((0, y), min(255, 255 * min(y, h - 1 - y) // EDGE))
    alpha = ImageChops.multiply(alpha, edge.resize((w, h)))
    out = im.convert("RGBA")
    out.putalpha(alpha)
    return out.quantize(COLORS, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)


OUT.mkdir(exist_ok=True)
for src in sorted(SRC.glob("*.jpg")):
    bake(src).save(OUT / f"{src.stem}.png", optimize=True)
    print(src.stem, (OUT / f"{src.stem}.png").stat().st_size)

if len(sys.argv) > 1:
    tile = Image.open(ROOT / "res/img/map-bg.png").convert("RGBA")
    sheet = Image.new("RGBA", (tile.width * 5, tile.height * 2))
    for i, src in enumerate(sorted(OUT.glob("*.png"))):
        x, y = (i % 5) * tile.width, (i // 5) * tile.height
        sheet.paste(tile, (x, y))
        band = Image.open(src).convert("RGBA").resize((tile.width, tile.height))
        sheet.alpha_composite(band, (x, y))
    sheet.convert("RGB").save(sys.argv[1])
