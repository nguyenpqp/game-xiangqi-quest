# Bakes art/ui/map-gate.png and art/ui/map-gate-locked.png from a ZPS AI gate tower with its background removed.
# Run: python scripts/gate-art.py <path to the generated PNG>
import sys
from pathlib import Path

from PIL import Image, ImageEnhance

OUT = Path(__file__).resolve().parent.parent / "art/ui"
WIDTH = 240
# The locked gate fades toward the map's paper, as the locked node stones do.
PAPER = (236, 226, 200)

gate = Image.open(sys.argv[1]).convert("RGBA")
gate = gate.crop(gate.getchannel("A").point(lambda a: 255 if a > 16 else 0).getbbox())
gate = gate.resize((WIDTH, round(gate.height * WIDTH / gate.width)), Image.Resampling.LANCZOS)
gate.save(OUT / "map-gate.png", optimize=True)

alpha = gate.getchannel("A")
faded = ImageEnhance.Color(gate.convert("RGB")).enhance(0.25)
faded = Image.blend(faded, Image.new("RGB", gate.size, PAPER), 0.35).convert("RGBA")
faded.putalpha(alpha)
faded.save(OUT / "map-gate-locked.png", optimize=True)
print(gate.size)
