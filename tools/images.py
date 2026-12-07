"""Make the site's images from the app's screenshots and logo. Run once when they change:

    python3 tools/images.py

Needs Pillow. The outputs in src/img/ are committed, so the site build itself needs nothing but Node.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src" / "img" / "source"
OUT = ROOT / "src" / "img"
FONTS = ROOT / "src" / "fonts"

GROUND = (14, 16, 19)
SIGNAL = (94, 234, 212)
TEXT = (230, 232, 236)
DIM = (163, 172, 186)


def screenshots():
    for png in sorted(SRC.glob("*.png")):
        im = Image.open(png).convert("RGB")
        # Never upscale: a smaller source (a cropped dialog) keeps its own width as the large size.
        large = min(1400, im.width)
        if im.width > large:
            im = im.resize((large, round(im.height * large / im.width)), Image.LANCZOS)
        for width in sorted({large, 800}, reverse=True):
            sized = im if im.width == width else im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
            sized.save(OUT / f"{png.stem}-{width}.webp", "WEBP", quality=82, method=6)
        # The fallback for browsers without WebP: a 256-colour PNG, which UI screenshots survive.
        im.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(
            OUT / f"{png.stem}-{large}.png", optimize=True
        )


def mark(draw, x, y, s, hole):
    """The logo on a 20-unit grid (icon-source.svg): line through three dots, the middle one hollow."""
    p = [(x + 3 * s, y + 15 * s), (x + 10 * s, y + 9 * s), (x + 17 * s, y + 5 * s)]
    draw.line(p, fill=SIGNAL, width=round(1.6 * s), joint="curve")
    r = 2.3 * s
    for i, (cx, cy) in enumerate(p):
        box = (cx - r, cy - r, cx + r, cy + r)
        if i == 1:
            draw.ellipse(box, fill=hole, outline=SIGNAL, width=round(1.6 * s))
        else:
            draw.ellipse(box, fill=SIGNAL)


def icons():
    # Supersample then shrink, so small sizes stay smooth.
    def tile(size):
        big = size * 8
        im = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        d = ImageDraw.Draw(im)
        d.rounded_rectangle((0, 0, big - 1, big - 1), radius=big * 0.22, fill=(17, 20, 24, 255))
        mark(d, big * 0.1, big * 0.1, big * 0.8 / 20, (17, 20, 24, 255))
        return im.resize((size, size), Image.LANCZOS)

    tile(48).save(OUT / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    tile(180).convert("RGB").save(OUT / "apple-touch-icon.png", optimize=True)


def og_image():
    w, h = 1200, 630
    im = Image.new("RGB", (w, h), GROUND)
    d = ImageDraw.Draw(im)
    head = ImageFont.truetype(str(FONTS / "space-grotesk-latin-600-normal.woff2"), 76)
    body = ImageFont.truetype(str(FONTS / "inter-latin-400-normal.woff2"), 30)
    mark(d, 72, 56, 4.4, GROUND)
    d.text((168, 78), "Hopkeel", font=ImageFont.truetype(str(FONTS / "space-grotesk-latin-600-normal.woff2"), 44), fill=TEXT)
    d.text((72, 200), "SSH for teams,\nkept in your own git.", font=head, fill=TEXT, spacing=10)
    d.text(
        (72, 420),
        "An open-source desktop SSH client. Team vaults sync\nthrough your git; passwords and keys are end-to-end\nencrypted. For Linux, macOS and Windows.",
        font=body,
        fill=DIM,
        spacing=12,
    )
    im.save(OUT / "og.png", optimize=True)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    screenshots()
    icons()
    og_image()
