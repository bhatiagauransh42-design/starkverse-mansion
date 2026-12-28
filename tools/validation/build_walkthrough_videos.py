"""
Builds smooth 1280x720 30fps H.264 MP4 cinematic walkthrough/showcase reels
from the high-resolution mansion renders in reports/screenshots/.
"""

import subprocess
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
SHOTS = ROOT / "reports" / "screenshots"
OUT_DIR = ROOT / "reports" / "videos"
OUT_DIR.mkdir(parents=True, exist_ok=True)

W, H = 1280, 720
FPS = 30


def fit_cover(img: np.ndarray, scale: float, pan_x: float, pan_y: float) -> np.ndarray:
    """Smooth Ken Burns crop+zoom from source image onto 1280x720."""
    sh, sw = img.shape[:2]
    target_ar = W / H
    src_ar = sw / sh
    if src_ar > target_ar:
        base_h = sh
        base_w = int(sh * target_ar)
    else:
        base_w = sw
        base_h = int(sw / target_ar)

    crop_w = max(1, int(base_w / scale))
    crop_h = max(1, int(base_h / scale))
    max_x = max(0, sw - crop_w)
    max_y = max(0, sh - crop_h)
    x0 = int(max_x * np.clip(pan_x, 0.0, 1.0))
    y0 = int(max_y * np.clip(pan_y, 0.0, 1.0))
    crop = img[y0 : y0 + crop_h, x0 : x0 + crop_w]
    return cv2.resize(crop, (W, H), interpolation=cv2.INTER_CUBIC)


def draw_stark_caption(frame: np.ndarray, tag: str, title: str, alpha: float) -> np.ndarray:
    """Draws a minimal translucent Stark/JARVIS corner label."""
    if alpha <= 0.01:
        return frame
    out = frame.copy()
    overlay = frame.copy()
    x1, y1, x2, y2 = 42, H - 108, 490, H - 40
    cv2.rectangle(overlay, (x1, y1), (x2, y2), (14, 22, 34), -1)
    cv2.rectangle(overlay, (x1, y1), (x1 + 4, y2), (232, 200, 0), -1)  # cyan BGR
    cv2.rectangle(overlay, (x1, y1), (x2, y2), (110, 96, 20), 1)
    cv2.addWeighted(overlay, 0.68 * alpha, out, 1.0 - 0.68 * alpha, 0, out)

    cv2.putText(out, tag, (x1 + 18, y1 + 24), cv2.FONT_HERSHEY_SIMPLEX, 0.44, (232, 200, 0), 1, cv2.LINE_AA)
    cv2.putText(out, title, (x1 + 18, y1 + 52), cv2.FONT_HERSHEY_SIMPLEX, 0.72, (255, 245, 232), 2, cv2.LINE_AA)
    return out


def ease_in_out(t: float) -> float:
    return t * t * (3.0 - 2.0 * t)


def build_reel(out_mp4: Path, slides: list[tuple[str, str, str, float, float, float, float]], hold_sec: float = 3.2, xfade_sec: float = 0.65):
    tmp_raw = out_mp4.with_suffix(".raw.mp4")
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(tmp_raw), fourcc, FPS, (W, H))

    hold_frames = int(hold_sec * FPS)
    xfade_frames = int(xfade_sec * FPS)

    rendered_clips: list[list[np.ndarray]] = []
    for fname, tag, title, s0, s1, px0, px1 in slides:
        img = cv2.imread(str(SHOTS / fname))
        if img is None:
            print(f"SKIP missing {fname}")
            continue
        clip = []
        total = hold_frames + xfade_frames
        for i in range(total):
            u = ease_in_out(i / max(1, total - 1))
            sc = s0 + (s1 - s0) * u
            px = px0 + (px1 - px0) * u
            py = 0.5
            fr = fit_cover(img, sc, px, py)
            # Caption fade in/out
            cap_a = 1.0
            if i < 12:
                cap_a = i / 12.0
            elif i > total - 18:
                cap_a = max(0.0, (total - i) / 18.0)
            fr = draw_stark_caption(fr, tag, title, cap_a)
            clip.append(fr)
        rendered_clips.append(clip)

    for ci, clip in enumerate(rendered_clips):
        end_idx = len(clip) - xfade_frames if ci < len(rendered_clips) - 1 else len(clip)
        start_idx = xfade_frames if ci > 0 else 0
        for fr in clip[start_idx:end_idx]:
            writer.write(fr)
        if ci < len(rendered_clips) - 1:
            nxt = rendered_clips[ci + 1]
            for k in range(xfade_frames):
                w = ease_in_out((k + 1) / (xfade_frames + 1))
                blended = cv2.addWeighted(clip[end_idx + k], 1.0 - w, nxt[k], w, 0)
                writer.write(blended)

    writer.release()

    # Re-encode with ffmpeg libx264 yuv420p + faststart for universal GitHub playback
    cmd = [
        "ffmpeg", "-y", "-i", str(tmp_raw),
        "-c:v", "libx264", "-preset", "medium", "-crf", "23",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        str(out_mp4),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    tmp_raw.unlink(missing_ok=True)
    if res.returncode != 0:
        raise RuntimeError(f"ffmpeg failed: {res.stderr[-400:]}")
    sz_mb = out_mp4.stat().st_size / (1024 * 1024)
    print(f"BUILT {out_mp4.name} ({sz_mb:.2f} MB)")


def main():
    full_slides = [
        ("m3_blender_exterior_assembled.png", "STARKVERSE // MALIBU POINT 10880", "MALIBU CLIFFSIDE EXTERIOR", 1.00, 1.12, 0.40, 0.65),
        ("exterior_daytime.png",              "EXTERIOR // DAYLIGHT",             "TERRACE & OCEANFRONT",      1.08, 1.00, 0.60, 0.35),
        ("exterior_nighttime.png",            "EXTERIOR // NIGHT STEALTH",        "ILLUMINATED ESTATE",        1.00, 1.10, 0.35, 0.62),
        ("m4_blender_living_area.png",        "INTERIOR // MAIN FLOOR",           "LIVING ROTUNDA (CYCLES)",   1.02, 1.14, 0.30, 0.70),
        ("main_living_area.png",              "INTERIOR // MAIN FLOOR",           "LOUNGE & OCEAN VIEW",       1.10, 1.00, 0.65, 0.35),
        ("m4_blender_hall_of_armor.png",      "SUB-LEVEL // WORKSHOP",            "HALL OF ARMOR (CYCLES)",    1.00, 1.14, 0.45, 0.58),
        ("hall_of_armor.png",                 "SUB-LEVEL // VAULT",               "MK2 - MK6 ARMOR BAYS",      1.10, 1.00, 0.55, 0.45),
        ("workshop.png",                      "SUB-LEVEL // R&D LAB",             "STARK WORKSHOP BAY",        1.00, 1.12, 0.32, 0.68),
        ("garage.png",                        "SUB-LEVEL // GARAGE",              "UNDERGROUND VEHICLE BAY",   1.08, 1.00, 0.62, 0.38),
        ("jarvis_laboratory.png",             "INTERIOR // AI CORE",              "J.A.R.V.I.S. LABORATORY",   1.00, 1.12, 0.40, 0.62),
        ("third_person_exploration.png",      "STARKVERSE // PHASE 1",            "EXPLORATION SHOWCASE",      1.08, 1.00, 0.50, 0.50),
    ]
    highlight_slides = [
        ("m3_blender_exterior_assembled.png", "STARKVERSE // MALIBU",             "COASTLINE & MANSION",       1.00, 1.14, 0.35, 0.70),
        ("exterior_nighttime.png",            "EXTERIOR // NIGHT",                "ARCHITECTURAL LIGHTING",    1.02, 1.12, 0.65, 0.35),
        ("m4_blender_living_area.png",        "INTERIOR // ROTUNDA",              "MAIN LIVING AREA",          1.00, 1.14, 0.30, 0.68),
        ("m4_blender_hall_of_armor.png",      "SUB-LEVEL // VAULT",               "HALL OF ARMOR SHOWCASE",    1.02, 1.14, 0.55, 0.45),
    ]

    build_reel(OUT_DIR / "stark_mansion_full_walkthrough.mp4", full_slides, hold_sec=2.6, xfade_sec=0.6)
    build_reel(OUT_DIR / "stark_mansion_exterior_to_armor.mp4", highlight_slides, hold_sec=2.8, xfade_sec=0.65)


if __name__ == "__main__":
    main()
