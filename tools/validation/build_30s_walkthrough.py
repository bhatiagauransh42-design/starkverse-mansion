"""
Renders an exact 30.0-second (900 frames @ 30fps) 1280x720 cinematic H.264 MP4
walkthrough of Star Mansion 2.0.1a from the high-resolution Cycles & runtime renders.
"""

import subprocess
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
SHOTS = ROOT / "reports" / "screenshots"
OUT_DIR = ROOT / "reports" / "videos"
OUT_DIR.mkdir(parents=True, exist_ok=True)
OUT_MP4 = OUT_DIR / "stark_mansion_30s_walkthrough.mp4"

W, H = 1280, 720
FPS = 30
TARGET_FRAMES = 30 * FPS  # Exact 30.0 seconds = 900 frames


def make_vignette_mask() -> np.ndarray:
    y, x = np.ogrid[:H, :W]
    cx, cy = W / 2.0, H / 2.0
    rx = (x - cx) / (W * 0.62)
    ry = (y - cy) / (H * 0.62)
    dist = np.sqrt(rx * rx + ry * ry)
    vig = np.clip(1.0 - 0.38 * (dist ** 2), 0.56, 1.0).astype(np.float32)
    return vig[..., None]


VIG = make_vignette_mask()


def cine_grade(frame: np.ndarray) -> np.ndarray:
    f = frame.astype(np.float32) / 255.0
    # Crisp S-curve contrast + subtle cool shadow / warm highlight split
    f = np.clip((f - 0.5) * 1.08 + 0.5, 0.0, 1.0)
    f[..., 0] = np.clip(f[..., 0] * 1.02, 0.0, 1.0)  # subtle cool blue shadows
    f[..., 2] = np.clip(f[..., 2] * 1.015, 0.0, 1.0)
    f *= VIG
    out = (f * 255.0).astype(np.uint8)
    # Sleek cinema letterbox bars (46px top & bottom)
    out[:46, :] = 0
    out[H - 46 :, :] = 0
    return out


def fit_ken_burns(img: np.ndarray, scale: float, px: float, py: float) -> np.ndarray:
    sh, sw = img.shape[:2]
    target_ar = W / H
    src_ar = sw / sh
    if src_ar > target_ar:
        base_h, base_w = sh, int(sh * target_ar)
    else:
        base_w, base_h = sw, int(sw / target_ar)

    cw = max(1, int(base_w / scale))
    ch = max(1, int(base_h / scale))
    x0 = int(max(0, sw - cw) * np.clip(px, 0.0, 1.0))
    y0 = int(max(0, sh - ch) * np.clip(py, 0.0, 1.0))
    crop = img[y0 : y0 + ch, x0 : x0 + cw]
    return cv2.resize(crop, (W, H), interpolation=cv2.INTER_CUBIC)


def ease_sine(t: float) -> float:
    return 0.5 - 0.5 * np.cos(np.pi * np.clip(t, 0.0, 1.0))


def draw_label(frame: np.ndarray, num: str, title: str, sub: str, alpha: float) -> np.ndarray:
    if alpha <= 0.02:
        return frame
    out = frame.copy()
    ov = frame.copy()
    # Subtle bottom-left gradient backing above letterbox
    y_top, y_bot = H - 142, H - 56
    cv2.rectangle(ov, (0, y_top), (540, y_bot), (6, 8, 12), -1)
    cv2.addWeighted(ov, 0.42 * alpha, out, 1.0 - 0.42 * alpha, 0, out)

    # Gold hairline accent bar
    gold = (79, 168, 212)  # #d4a84f in BGR
    cv2.line(out, (48, y_top + 18), (48, y_bot - 14), gold, 3, cv2.LINE_AA)
    cv2.putText(out, f"{num}  //  {sub}", (64, y_top + 32), cv2.FONT_HERSHEY_SIMPLEX, 0.42, gold, 1, cv2.LINE_AA)
    cv2.putText(out, title, (64, y_top + 64), cv2.FONT_HERSHEY_SIMPLEX, 0.86, (245, 245, 245), 2, cv2.LINE_AA)
    return out


def draw_title_card(t_norm: float) -> np.ndarray:
    frame = np.zeros((H, W, 3), dtype=np.uint8)
    frame[:] = (8, 9, 12)
    alpha = ease_sine(min(1.0, t_norm * 2.8)) * (1.0 - ease_sine(max(0.0, (t_norm - 0.72) / 0.28)))
    col_white = (int(245 * alpha), int(245 * alpha), int(245 * alpha))
    col_gold = (int(79 * alpha), int(168 * alpha), int(212 * alpha))
    col_sub = (int(160 * alpha), int(165 * alpha), int(175 * alpha))

    cv2.putText(frame, "STARKVERSE  //  MALIBU POINT 10880", (392, 318), cv2.FONT_HERSHEY_SIMPLEX, 0.52, col_gold, 1, cv2.LINE_AA)
    cv2.putText(frame, "STAR MANSION", (352, 386), cv2.FONT_HERSHEY_SIMPLEX, 1.9, col_white, 4, cv2.LINE_AA)
    cv2.putText(frame, "2.0.1a  ARCHITECTURAL WALKTHROUGH", (406, 428), cv2.FONT_HERSHEY_SIMPLEX, 0.48, col_sub, 1, cv2.LINE_AA)
    return frame


def main():
    # 10 visual scenes + 1.4s intro title = exact 30.0 seconds!
    scenes = [
        ("m3_blender_exterior_assembled.png", "01", "MALIBU EXTERIOR",     "CLIFFSIDE ESTATE",         1.00, 1.14, 0.35, 0.68),
        ("exterior_daytime.png",              "02", "TERRACE & OCEAN",     "DAYLIGHT ELEVATION",       1.10, 1.00, 0.65, 0.32),
        ("exterior_nighttime.png",            "03", "NIGHT STEALTH",       "ARCHITECTURAL LIGHTING",   1.00, 1.12, 0.35, 0.65),
        ("m4_blender_living_area.png",        "04", "LIVING ROTUNDA",      "CYCLES SHOWCASE",          1.02, 1.15, 0.25, 0.72),
        ("main_living_area.png",              "05", "OCEANFRONT LOUNGE",   "REAL-TIME RUNTIME",        1.10, 1.00, 0.68, 0.32),
        ("m4_blender_hall_of_armor.png",      "06", "HALL OF ARMOR",       "SUB-LEVEL VAULT",          1.00, 1.16, 0.42, 0.58),
        ("hall_of_armor.png",                 "07", "MARK II - VI BAYS",   "VERTICAL LED VAULT",       1.12, 1.00, 0.60, 0.40),
        ("workshop.png",                      "08", "WORKSHOP & HUB",      "R&D ENGINEERING BAY",      1.00, 1.12, 0.30, 0.70),
        ("garage.png",                        "09", "UNDERGROUND GARAGE",  "REINFORCED VEHICLE BAY",   1.10, 1.00, 0.66, 0.34),
        ("jarvis_laboratory.png",             "10", "J.A.R.V.I.S. LAB",    "AI & MEDICAL SUITE",       1.00, 1.14, 0.40, 0.60),
    ]

    intro_frames = 42  # 1.4s
    xfade = 16         # 0.53s smooth cross-fade
    outro_fade = 22    # 0.73s fade to black
    # Total = intro + N * clip_body - (N-1)*xfade => solve clip_len for EXACT 900 frames!
    remaining = TARGET_FRAMES - intro_frames
    n = len(scenes)
    # Using body stride: total = intro + n * stride + xfade => stride = (remaining - xfade) // n
    stride = (remaining - xfade) // n  # 84 frames each
    clip_len = stride + xfade          # 100 frames rendered per scene

    tmp_raw = OUT_MP4.with_suffix(".raw.mp4")
    writer = cv2.VideoWriter(str(tmp_raw), cv2.VideoWriter_fourcc(*"mp4v"), FPS, (W, H))

    written = 0

    # 1. Title Card
    for i in range(intro_frames):
        writer.write(draw_title_card(i / max(1, intro_frames - 1)))
        written += 1

    # 2. Stream scenes directly to VideoWriter (keeps only 16-frame tail -> ~44 MB peak RAM!)
    prev_tail = None
    for ci, (fname, num, title, sub, s0, s1, px0, px1) in enumerate(scenes):
        img = cv2.imread(str(SHOTS / fname))
        if img is None:
            raise FileNotFoundError(SHOTS / fname)

        cur_tail = []
        for i in range(clip_len):
            u = ease_sine(i / max(1, clip_len - 1))
            fr = fit_ken_burns(img, s0 + (s1 - s0) * u, px0 + (px1 - px0) * u, 0.5)
            fr = cine_grade(fr)
            cap_a = 1.0
            if i < 14:
                cap_a = i / 14.0
            elif i > clip_len - 18:
                cap_a = max(0.0, (clip_len - i) / 18.0)
            fr = draw_label(fr, num, title, sub, cap_a)

            if ci == 0 and i < 12:
                fr = (fr.astype(np.float32) * (i / 12.0)).astype(np.uint8)
            if ci == n - 1 and i >= clip_len - outro_fade:
                k = (clip_len - 1 - i) / max(1, outro_fade - 1)
                fr = (fr.astype(np.float32) * ease_sine(k)).astype(np.uint8)

            if ci > 0 and i < xfade:
                w = ease_sine((i + 1) / (xfade + 1))
                writer.write(cv2.addWeighted(prev_tail[i], 1.0 - w, fr, w, 0))
                written += 1
            elif ci < n - 1 and i >= clip_len - xfade:
                cur_tail.append(fr)
            else:
                writer.write(fr)
                written += 1

        prev_tail = cur_tail

    # Pad any rounding frame to exact 900 frames (30.00s)
    black = np.zeros((H, W, 3), dtype=np.uint8)
    while written < TARGET_FRAMES:
        writer.write(black)
        written += 1
    writer.release()

    cmd = [
        "ffmpeg", "-y", "-i", str(tmp_raw),
        "-c:v", "libx264", "-preset", "medium", "-crf", "22",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        str(OUT_MP4),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    tmp_raw.unlink(missing_ok=True)
    if res.returncode != 0:
        raise RuntimeError(res.stderr[-400:])

    sz_mb = OUT_MP4.stat().st_size / (1024 * 1024)
    print(f"BUILT {OUT_MP4.name} | frames={written} ({written/FPS:.2f}s) | size={sz_mb:.2f} MB")


if __name__ == "__main__":
    main()
