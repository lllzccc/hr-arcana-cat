"""Remove near-white backgrounds from hero energy-gather frames."""
from pathlib import Path

import numpy as np
from PIL import Image

src_dir = Path(r"A:\AIcompetition\game-like starter\public\assets\game\hero-energy-gather")
backup_dir = src_dir / "with-white-bg"
backup_dir.mkdir(exist_ok=True)

for path in sorted(src_dir.glob("frame-*.png")):
    img = Image.open(path).convert("RGBA")
    arr = np.array(img).astype(np.float32)
    rgb = arr[:, :, :3]
    # Near-white / light gray studio backdrop
    brightness = rgb.mean(axis=2)
    maxc = rgb.max(axis=2)
    minc = rgb.min(axis=2)
    chroma = maxc - minc
    # Soft matte: bright + low chroma => transparent
    white = (brightness > 210) & (chroma < 28)
    soft = (brightness > 185) & (chroma < 35) & ~white
    alpha = np.full(brightness.shape, 255.0, dtype=np.float32)
    alpha[white] = 0
    # Feather soft edge into transparency
    alpha[soft] = np.clip((220 - brightness[soft]) / 35.0, 0, 1) * 255

    # Extra pass: corners / edges that are still pale gray
    pale = (brightness > 230) & (chroma < 40)
    alpha[pale] = 0

    out = arr.copy()
    out[:, :, 3] = alpha
    # Zero RGB on fully transparent pixels to avoid fringing
    out[alpha < 8, :3] = 0

    if not (backup_dir / path.name).exists():
        Image.open(path).save(backup_dir / path.name)

    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA").save(path, optimize=True)
    print(path.name, "alpha mean", float(alpha.mean()), "transparent%", float((alpha < 8).mean() * 100))
