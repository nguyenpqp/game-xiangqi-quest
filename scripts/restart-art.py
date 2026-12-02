# Draws art/ui/hud-restart.png: a circular arrow in the look of the kit's Home and Settings keys
# (cream fill, dark outline, a sage shade along the lower inside edge).
# Run: python scripts/restart-art.py
import math
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

SCALE = 4
SIZE = 100 * SCALE
CREAM = (255, 244, 220, 255)
OUTLINE = (82, 56, 58, 255)
SHADE = (166, 186, 171, 255)

c = SIZE / 2
radius = SIZE * 0.27
band = SIZE * 0.17
start, end = 40, 330  # degrees, clockwise on screen from the right; the gap sits at the upper right

shape = Image.new("L", (SIZE, SIZE), 0)
draw = ImageDraw.Draw(shape)
box = (c - radius - band / 2, c - radius - band / 2, c + radius + band / 2, c + radius + band / 2)
draw.arc(box, start, end, fill=255, width=round(band))
a = math.radians(start)
x, y = c + radius * math.cos(a), c + radius * math.sin(a)
draw.ellipse((x - band / 2, y - band / 2, x + band / 2, y + band / 2), fill=255)
a = math.radians(end)
x, y = c + radius * math.cos(a), c + radius * math.sin(a)
tx, ty = -math.sin(a), math.cos(a)  # direction of travel at the arc's end
nx, ny = math.cos(a), math.sin(a)
head = band * 1.15
draw.polygon(
    [(x + tx * head * 1.3, y + ty * head * 1.3), (x + nx * head, y + ny * head), (x - nx * head, y - ny * head)],
    fill=255,
)

outline = shape.filter(ImageFilter.MaxFilter(21))
shade = ImageChops.subtract(shape, ImageChops.offset(shape, 0, -4 * SCALE))

art = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
art.paste(OUTLINE, mask=outline)
art.paste(CREAM, mask=shape)
art.paste(SHADE, mask=ImageChops.multiply(shade, shape))
art = art.resize((100, 100), Image.Resampling.LANCZOS)
art.save(Path(__file__).parent.parent / "art" / "ui" / "hud-restart.png")
