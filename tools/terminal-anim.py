"""Encode the Terminal scene's animation from tools/terminal-frames.mjs's output:

    python3 tools/terminal-anim.py <frames dir>

Writes src/img/terminal-anim-{1400,800}.webp (animated WebP, about 85 KB and 40 KB) and copies the last frame to
src/img/source/terminal.png, the still for reduced motion; run tools/images.py after it. Needs Pillow.
"""

import json
import shutil
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
frames_dir = Path(sys.argv[1])
paths = sorted(frames_dir.glob("f*.png"))
durations = json.loads((frames_dir / "durations.json").read_text())
assert len(paths) == len(durations), (len(paths), len(durations))
frames = [Image.open(p).convert("RGB") for p in paths]
for width in (1400, 800):
    sized = frames if width == frames[0].width else [
        f.resize((width, round(f.height * width / f.width)), Image.LANCZOS) for f in frames
    ]
    sized[0].save(ROOT / "src" / "img" / f"terminal-anim-{width}.webp", "WEBP", save_all=True,
                  append_images=sized[1:], duration=durations, loop=0, quality=80, method=6, minimize_size=True)
shutil.copy(paths[-1], ROOT / "src" / "img" / "source" / "terminal.png")
