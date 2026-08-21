from pathlib import Path
import cv2

vid = Path(r"D:\hr-arcana-cat-master\hr-arcana-cat-master\public\assets\ui\victory-settle.mp4")
out_dir = Path(r"D:\hr-arcana-cat-master\hr-arcana-cat-master\.tmp-video-frames")
out_dir.mkdir(exist_ok=True)

cap = cv2.VideoCapture(str(vid))
fps = cap.get(cv2.CAP_PROP_FPS)
count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
print(f"size={w}x{h} fps={fps:.2f} frames={count} duration={count/max(fps,0.001):.2f}s")

indices = [0, max(0, count // 4), max(0, count // 2), max(0, count * 3 // 4), max(0, count - 1)]
for i in indices:
    cap.set(cv2.CAP_PROP_POS_FRAMES, i)
    ok, frame = cap.read()
    if not ok:
        print("fail", i)
        continue
    path = out_dir / f"frame_{i:05d}.jpg"
    cv2.imwrite(str(path), frame, [int(cv2.IMWRITE_JPEG_QUALITY), 85])
    print("wrote", path.name, frame.shape)
cap.release()
