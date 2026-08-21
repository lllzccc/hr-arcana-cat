"""Knock out the black studio background from the card-dock cloth."""
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

SRC = next(Path(r"D:\Users\Desktop\card").glob("*16_15_04.png"))
DEST = Path(r"A:\AIcompetition\game-like starter-wireframe\public\assets\ui\card-dock.png")


def flood_bg(hard_bg: np.ndarray) -> np.ndarray:
    h, w = hard_bg.shape
    mask = np.zeros((h, w), np.uint8)
    q = deque()

    def add(y: int, x: int) -> None:
        if 0 <= y < h and 0 <= x < w and mask[y, x] == 0 and hard_bg[y, x]:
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


def connected_opaque(alpha: np.ndarray, min_size: int = 150) -> np.ndarray:
    h, w = alpha.shape
    vis = np.zeros((h, w), np.uint8)
    out = alpha.copy()
    dirs = ((-1, 0), (1, 0), (0, -1), (0, 1))
    for y in range(h):
        for x in range(w):
            if vis[y, x] or alpha[y, x] < 10:
                continue
            q = deque([(y, x)])
            vis[y, x] = 1
            cells = [(y, x)]
            while q:
                cy, cx = q.popleft()
                for dy, dx in dirs:
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and vis[ny, nx] == 0 and alpha[ny, nx] >= 10:
                        vis[ny, nx] = 1
                        q.append((ny, nx))
                        cells.append((ny, nx))
            if len(cells) < min_size:
                for cy, cx in cells:
                    out[cy, cx] = 0
    return out


def main() -> None:
    rgb = np.array(Image.open(SRC).convert("RGB")).astype(np.float32)
    h, w = rgb.shape[:2]
    maxc = rgb.max(axis=2)
    chroma = rgb.max(axis=2) - rgb.min(axis=2)

    hard = 14
    bg = flood_bg(maxc <= hard)
    bg_img = Image.fromarray((bg.astype(np.uint8) * 255))

    alpha = np.full((h, w), 255.0, np.float32)
    alpha[bg] = 0

    prev = bg.copy()
    for k in (3, 5, 7):
        dilated = np.array(bg_img.filter(ImageFilter.MaxFilter(k))) > 0
        ring = dilated & ~prev
        gray_dark = (maxc < 55) & (chroma < 18)
        mid_dark = maxc < 38
        kill = ring & (gray_dark | mid_dark)
        fade = ring & ~kill & (maxc < 80)
        alpha[kill] = 0
        t = np.clip((maxc - 20) / 60.0, 0, 1)
        alpha[fade] = np.minimum(alpha[fade], t[fade] * 255)
        prev = dilated

    alpha = connected_opaque(alpha, 150)

    a = np.clip(alpha / 255.0, 0, 1)
    safe = np.maximum(a, 1e-6)
    clean = np.clip(rgb / safe[:, :, None], 0, 255)
    full = a >= 0.97
    clean[full] = rgb[full]
    clean[a < 0.02] = 0

    out = np.dstack([clean.astype(np.uint8), np.clip(alpha, 0, 255).astype(np.uint8)])
    ys, xs = np.where(out[:, :, 3] > 8)
    pad = 2
    box = (
        max(int(xs.min()) - pad, 0),
        max(int(ys.min()) - pad, 0),
        min(int(xs.max()) + pad + 1, w),
        min(int(ys.max()) + pad + 1, h),
    )
    cropped = Image.fromarray(out).crop(box)
    DEST.parent.mkdir(parents=True, exist_ok=True)
    cropped.save(DEST, optimize=True)

    a2 = np.array(cropped)[:, :, 3]
    rgb2 = np.array(cropped)[:, :, :3]
    max2 = rgb2.max(axis=2)
    print("src", SRC.name)
    print("size", cropped.size, "aspect", round(cropped.size[0] / cropped.size[1], 4))
    print("crop box", box)
    print("transparent%", round(float((a2 == 0).mean() * 100), 2))
    print("corners alpha", int(a2[0, 0]), int(a2[0, -1]), int(a2[-1, 0]), int(a2[-1, -1]))
    print("top opaque", int((a2[0] > 10).sum()), "/", a2.shape[1])
    print("bottom opaque", int((a2[-1] > 10).sum()), "/", a2.shape[1])
    print("opaque dark maxc<16", int(((max2 < 16) & (a2 > 200)).sum()))
    print("opaque dark maxc<24", int(((max2 < 24) & (a2 > 200)).sum()))


if __name__ == "__main__":
    main()
