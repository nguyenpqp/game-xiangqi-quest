# Draws art/fx/seal-win.png: a red seal with the character for "win" cut out of it, so no CJK font is needed at runtime.
# The glyph comes from Noto Serif TC Black (SIL Open Font License 1.1):
# https://github.com/notofonts/noto-cjk/raw/main/Serif/SubsetOTF/TC/NotoSerifTC-Black.otf
# Run: python scripts/seal-art.py <path to NotoSerifTC-Black.otf>
import random
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFont

SIZE = 256
RED = (178, 24, 30, 255)

font = ImageFont.truetype(sys.argv[1], 168)
red = Image.new("L", (SIZE, SIZE), 0)
draw = ImageDraw.Draw(red)
draw.rounded_rectangle((10, 10, 246, 246), radius=26, fill=255)

# Everything below cuts through the red: the inner frame, the character and the stamp's grain.
cut = Image.new("L", (SIZE, SIZE), 0)
holes = ImageDraw.Draw(cut)
holes.rounded_rectangle((28, 28, 228, 228), radius=14, outline=255, width=6)
holes.text((SIZE / 2, SIZE / 2 + 4), "勝", font=font, fill=255, anchor="mm")
rng = random.Random(7)
for _ in range(140):
    edge, t, d = rng.randrange(4), rng.randrange(10, 246), rng.randrange(8, 22)
    x, y = [(t, d), (t, SIZE - d), (d, t), (SIZE - d, t)][edge]
    r = rng.random() * 3.5 + 0.8
    holes.ellipse((x - r, y - r, x + r, y + r), fill=255)
for _ in range(90):
    r = rng.random() * 1.6 + 0.5
    x, y = rng.randrange(14, 242), rng.randrange(14, 242)
    holes.ellipse((x - r, y - r, x + r, y + r), fill=255)

seal = Image.new("RGBA", (SIZE, SIZE), RED)
seal.putalpha(ImageChops.subtract(red, cut))
seal.save(Path(__file__).parent.parent / "art" / "fx" / "seal-win.png")
