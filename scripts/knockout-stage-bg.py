"""Clean black bars and red generation fringe from the battle stage art."""
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

SRC = next(Path(r"D:\Users\Desktop\card").glob("*14_37_15*"))
DEST = Path(r"A:\AIcompetition\game-like starter-wireframe\public\assets\ui\stage-bg.png")


def flood(seed: np.ndarray) -> np.ndarray:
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


def dilate(mask: np.ndarray, k: int) -> np.ndarray:
    img = Image.fromarray((mask.astype(np.uint8) * 255))
    return np.array(img.filter(ImageFilter.MaxFilter(k))) > 0


def main() -> None:
    rgb = np.array(Image.open(SRC).convert("RGB"))
    r = rgb[:, :, 0].astype(np.int16)
    g = rgb[:, :, 1].astype(np.int16)
    b = rgb[:, :, 2].astype(np.int16)
    maxc = rgb.max(axis=2)
    red_fringe = (r >= 135) & (g <= 100) & (b <= 110) & (r >= g + 40)
    bg = flood((maxc <= 18) | red_fringe)
    keep = ~bg

    alpha_img = Image.fromarray((keep.astype(np.uint8) * 255))
    alpha_img = alpha_img.filter(ImageFilter.MedianFilter(5))
    alpha_img = alpha_img.filter(ImageFilter.MedianFilter(3))
    keep = np.array(alpha_img) > 127

    for _ in range(3):
        near = dilate(~keep, 3) & keep
        dirty = near & ((r - g >= 36) | (g < 95) | (maxc < 70))
        if not dirty.any():
            break
        keep[dirty] = False

    alpha = np.where(keep, 255, 0).astype(np.uint8)
    out_rgb = rgb.copy()
    out_rgb[alpha < 8] = 0
    out = np.dstack([out_rgb, alpha])
    ys, xs = np.where(alpha > 10)
    box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    cropped = Image.fromarray(out).crop(box)
    DEST.parent.mkdir(parents=True, exist_ok=True)
    cropped.save(DEST, optimize=True)

    c = np.array(cropped)
    print("size", cropped.size, "aspect", round(cropped.size[0] / cropped.size[1], 4))
    print("w1700 height", round(1700 * cropped.size[1] / cropped.size[0]))
    parch = np.zeros_like(c)
    parch[:, :, 0], parch[:, :, 1], parch[:, :, 2] = 232, 220, 196
    aa = (c[:, :, 3].astype(np.float32) / 255.0)[:, :, None]
    comp = (c[:, :, :3].astype(np.float32) * aa + parch[:, :, :3].astype(np.float32) * (1 - aa)).astype(np.uint8)
    preview = Path(r"A:\AIcompetition\game-like starter-wireframe\tmp-stage-on-parch.png")
    Image.fromarray(comp).save(preview)
    h, w = comp.shape[:2]
    Image.fromarray(comp).crop((0, 0, w, 90)).resize((w, 180)).save(
        Path(r"A:\AIcompetition\game-like starter-wireframe\tmp-stage-top.png")
    )


if __name__ == "__main__":
    main()
