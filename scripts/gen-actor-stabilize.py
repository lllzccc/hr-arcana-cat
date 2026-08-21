from pathlib import Path
from PIL import Image
import statistics

ROOT = Path(r"D:\hr-arcana-cat-master\hr-arcana-cat-master\public\assets\actors")
OUT = Path(r"D:\hr-arcana-cat-master\hr-arcana-cat-master\src\lib\actor-stabilize.ts")

CLIPS = {
    "hero": ["idle", "charge", "attack", "victory"],
    "boss": ["idle", "hit", "defeat"],
}


def torso(im: Image.Image, cut: int = 18) -> tuple[float, float]:
    alpha = im.split()[-1]
    width, height = im.size
    pixels = alpha.load()
    bbox = alpha.point(lambda p: 255 if p > cut else 0).getbbox()
    if not bbox:
        return width / 2, height * 0.72
    left, top, right, bottom = bbox
    y0 = int(top + (bottom - top) * 0.22)
    y1 = int(top + (bottom - top) * 0.78)
    mass = mx = my = 0
    for y in range(max(0, y0), min(height, y1)):
        for x in range(left, right):
            value = pixels[x, y]
            if value > cut:
                mass += value
                mx += x * value
                my += y * value
    if mass == 0:
        return (left + right) / 2, (top + bottom) / 2
    return mx / mass, my / mass


coords: dict[str, dict[str, list[tuple[float, float]]]] = {}
for side, names in CLIPS.items():
    coords[side] = {}
    for name in names:
        points: list[tuple[float, float]] = []
        for index in range(1, 9):
            image = Image.open(ROOT / side / name / f"frame_{index:02d}.png").convert("RGBA")
            points.append(torso(image))
        coords[side][name] = points
        xs = [p[0] for p in points]
        print(side, name, "x", round(min(xs), 1), round(max(xs), 1), "med", round(statistics.median(xs), 1))

lines = [
    'import type { ActorClip, ActorSide } from "./actor-clips";',
    "",
    "/** Translate each frame as a fraction of the 378x360 canvas so the torso",
    " *  stays on that side's idle rest pose instead of sliding left/right. */",
    "const SHIFT: Record<ActorSide, Record<string, Array<{ x: number; y: number }>>> = {",
]

for side, names in CLIPS.items():
    idle = coords[side]["idle"]
    home_x = statistics.median([point[0] for point in idle])
    home_y = statistics.median([point[1] for point in idle])
    width, height = 378.0, 360.0
    lines.append(f"  {side}: {{")
    for name in names:
        pairs = []
        for x, y in coords[side][name]:
            shift_x = (home_x - x) / width
            shift_y = ((home_y - y) / height) * 0.35
            pairs.append(f"{{ x: {shift_x:.4f}, y: {shift_y:.4f} }}")
        lines.append(f"    {name}: [{', '.join(pairs)}],")
    lines.append("  },")

lines.extend(
    [
        "};",
        "",
        "export function actorFrameShift(side: ActorSide, clip: ActorClip, frame: number) {",
        "  const frames = SHIFT[side][clip];",
        "  if (!frames?.length) return { x: 0, y: 0 };",
        "  return frames[Math.max(0, Math.min(frame, frames.length) - 1)] ?? { x: 0, y: 0 };",
        "}",
        "",
    ]
)

OUT.write_text("\n".join(lines), encoding="utf-8")
print("wrote", OUT)
