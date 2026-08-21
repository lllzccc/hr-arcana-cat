from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

root = Path(r"A:\AIcompetition\game-like starter\public\assets\adviser-dialog-v2")
path = root / "adviser-hint-panel-blank-alpha.png"
src = root / "adviser-hint-panel-blank-alpha.pre-clean.png"
if not src.exists():
    src = path

img = Image.open(src).convert("RGBA")
arr = np.array(img).astype(np.float32)
h, w = arr.shape[:2]

# Inner fill only — keep border ornaments + title tab.
inner = np.zeros((h, w), dtype=bool)
iy0, iy1 = int(h * 0.30), int(h * 0.84)
ix0, ix1 = int(w * 0.038), int(w * 0.962)
inner[iy0:iy1, ix0:ix1] = True
inner[: int(h * 0.36), : int(w * 0.20)] = False  # title tab
margin = 12
inner[: iy0 + margin, :] = False
inner[iy1 - margin :, :] = False
inner[:, : ix0 + margin] = False
inner[:, ix1 - margin :] = False

# Uniform dark wood, no yellowish leftover glyphs.
base = np.array([26.0, 17.0, 10.0], dtype=np.float32)
rng = np.random.default_rng(3)
noise = rng.normal(0, 1, (h, w, 3)).astype(np.float32)
fill = np.clip(base + noise * np.array([3.2, 2.4, 1.8]), 0, 255)

out = arr.copy()
replace = inner & (out[:, :, 3] > 40)
out[:, :, :3][replace] = fill[replace]

edge = Image.fromarray((replace.astype(np.uint8) * 255), mode="L").filter(ImageFilter.GaussianBlur(radius=1.6))
alpha_blend = np.array(edge).astype(np.float32) / 255.0
for c in range(3):
    out[:, :, c] = out[:, :, c] * alpha_blend + arr[:, :, c] * (1.0 - alpha_blend)

result = np.clip(out, 0, 255).astype(np.uint8)
Image.fromarray(result, "RGBA").save(path, optimize=True)

# Also bump mtime-friendly cache version by rewriting with same content check
print("clean dark fill done", path, "replaced", int(replace.sum()))
