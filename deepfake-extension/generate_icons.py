"""
generate_icons.py
─────────────────
Run once to create the required PNG icon assets for the Chrome extension.

Usage (run from inside deepfake-extension/):
    python generate_icons.py

Requires Pillow:
    pip install Pillow
"""

from PIL import Image, ImageDraw
import os

SIZES   = [16, 48, 128]
# Use abspath so this works regardless of cwd
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "icons")

os.makedirs(OUT_DIR, exist_ok=True)

for size in SIZES:
    img  = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Dark blue background circle
    draw.ellipse([0, 0, size - 1, size - 1], fill=(30, 40, 80, 255))

    # White inner circle (eye motif)
    margin = size // 4
    draw.ellipse(
        [margin, margin, size - margin - 1, size - margin - 1],
        fill=(255, 255, 255, 220),
    )

    path = os.path.join(OUT_DIR, f"icon{size}.png")
    img.save(path, "PNG")
    print(f"Created: {path}")

print("\nAll icons generated successfully.")
