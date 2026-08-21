"""Knock out black studio plus ChatGPT red/green/yellow fringe on the start button."""
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

SRC = next(Path(r"D:\Users\Desktop\card").glob("*17_54_17.png"))
DEST = Path(r"A:\AIcompetition\game-like starter-wireframe\public\assets\ui\start-enter.png")


def flood_bg(seed: np.ndarray) -> np.ndarray:
    h, w = seed.shape
    mask = np.zeros((h, w), np.uint8)
    q = deque()

    def add(y: int, x: int) -> None:
        if 0 <= y < h and 0 <= x < w and mask[y, x] == 0 and seed[y, x]:
            mask[y, x] = 1
            q.append((y, x))

    for x in range(w):
        add(0, x)
        add(h - 1, x)
    for y in range(h):
        add(y, 0)
        add(y, w - 1)
    while q:
        y, x = q.popleft()
        add(y - 1, x)
        add(y + 1, x)
        add(y, x - 1)
        add(y, x + 1)
    return mask.astype(bool)


def fringe_mask(r: np.ndarray, g: np.ndarray, b: np.ndarray) -> np.ndarray:
    # ChatGPT leftover primaries sitting on the silhouette.
    red = (r > 40) & (g < 22) & (b < 22)
    green = (g > 40) & (r < 22) & (b < 22)
    blue = (b > 40) & (r < 22) & (g < 22)
    magenta = (r > 40) & (b > 40) & (g < 20)
    cyan = (g > 40) & (b > 40) & (r < 20)
    lime = (g > 70) & (g > r + 30) & (g > b + 20)
    neon_yellow = (r > 180) & (g > 180) & (b < 45)
    return red | green | blue | magenta | cyan | lime | neon_yellow


def main() -> None:
    rgb = np.array(Image.open(SRC).convert("RGB")).astype(np.float32)
    h, w = rgb.shape[:2]
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    maxc = rgb.max(axis=2)
    chroma = maxc - rgb.min(axis=2)

    seed = (maxc <= 20) | fringe_mask(r, g, b)
    bg = flood_bg(seed)
    bg_img = Image.fromarray((bg.astype(np.uint8) * 255))

    for k in (3, 5, 7, 9):
        dilated = np.array(bg_img.filter(ImageFilter.MaxFilter(k))) > 0
        ring = dilated & ~bg
        grow = ring & (
            fringe_mask(r, g, b)
            | ((maxc < 38) & (chroma < 24))
            | ((r > 70) & (g < 55) & (b < 50))
            | ((g > 80) & (r < 55) & (b < 70))
        )
        bg = bg | grow
        bg_img = Image.fromarray((bg.astype(np.uint8) * 255))

    keep = ~bg
    keep = np.array(Image.fromarray((keep.astype(np.uint8) * 255)).filter(ImageFilter.MinFilter(7))) > 0
    alpha = np.zeros((h, w), np.float32)
    alpha[keep] = 255
    rgb2 = rgb.copy()

    ys, xs = np.where(alpha > 8)
    box = (
        max(int(xs.min()) - 2, 0),
        max(int(ys.min()) - 2, 0),
        min(int(xs.max()) + 3, w),
        min(int(ys.max()) + 3, h),
    )
    out = Image.fromarray(np.dstack([rgb2, alpha]).clip(0, 255).astype(np.uint8)).crop(box)
    DEST.parent.mkdir(parents=True, exist_ok=True)
    out.save(DEST, optimize=True)
    print(f"saved {DEST} {out.size}")


if __name__ == "__main__":
    main()
