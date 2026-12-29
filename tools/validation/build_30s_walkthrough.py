"""
Renders an exact 30.0-second (900 frames @ 30fps) rock-steady 1280x720 H.264 MP4
walkthrough of Star Mansion 2.0.1a:
- ZERO shaking / zero jittery panning (smooth ultra-subtle locked dolly only)
- Removes the redundant second Hall of Armor scene (keeps only the dramatic Cycles vault)
- Adds crisp animated pop-in sticker badges ("stickons") on every scene with spring overshoot
- Generates an original royalty-free punchy beat-synced bass/drum track (no copyrighted audio)
  muxed via ffmpeg AAC + libx264 yuv420p +faststart.
"""

import subprocess
import wave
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
DURATION = 30.0
TARGET_FRAMES = int(DURATION * FPS)  # Exact 900 frames
SR = 44100


def make_vignette() -> np.ndarray:
    y, x = np.ogrid[:H, :W]
    rx = (x - W / 2.0) / (W * 0.65)
    ry = (y - H / 2.0) / (H * 0.65)
    vig = np.clip(1.0 - 0.34 * (rx * rx + ry * ry), 0.60, 1.0).astype(np.float32)
    return vig[..., None]


VIG = make_vignette()


def cine_grade(frame: np.ndarray) -> np.ndarray:
    f = frame.astype(np.float32) / 255.0
    f = np.clip((f - 0.5) * 1.08 + 0.5, 0.0, 1.0)
    f *= VIG
    out = (f * 255.0).astype(np.uint8)
    # Clean widescreen letterbox bars
    out[:42, :] = 0
    out[H - 42 :, :] = 0
    return out


def fit_steady(img: np.ndarray, zoom: float) -> np.ndarray:
    """Strictly centered, rock-steady crop — ZERO horizontal/vertical shake."""
    sh, sw = img.shape[:2]
    target_ar = W / H
    src_ar = sw / sh
    if src_ar > target_ar:
        base_h, base_w = sh, int(sh * target_ar)
    else:
        base_w, base_h = sw, int(sw / target_ar)
    cw = max(1, int(base_w / zoom))
    ch = max(1, int(base_h / zoom))
    x0 = (sw - cw) // 2
    y0 = (sh - ch) // 2
    crop = img[y0 : y0 + ch, x0 : x0 + cw]
    return cv2.resize(crop, (W, H), interpolation=cv2.INTER_CUBIC)


def spring_pop(t: float) -> float:
    """Smooth spring overshoot easing for sticker pop-ins (0 -> 1.08 -> 1.0)."""
    if t <= 0.0:
        return 0.0
    if t >= 1.0:
        return 1.0
    return float(1.0 - np.exp(-6.5 * t) * np.cos(10.0 * t))


def draw_sticker(
    frame: np.ndarray,
    text: str,
    accent_bgr: tuple[int, int, int],
    cx: int,
    cy: int,
    angle_deg: float,
    appear_t: float,
) -> np.ndarray:
    """Draws a crisp tilted pill sticker badge that pops cleanly into the frame."""
    s = spring_pop(appear_t)
    if s <= 0.04:
        return frame

    font = cv2.FONT_HERSHEY_SIMPLEX
    scale = 0.62
    thick = 2
    (tw, th), _ = cv2.getTextSize(text, font, scale, thick)
    pad_x, pad_y = 22, 13
    bw, bh = tw + pad_x * 2, th + pad_y * 2

    # Canvas with alpha mask for clean rotated overlay
    pad = 40
    cw, ch = bw + pad * 2, bh + pad * 2
    patch = np.zeros((ch, cw, 3), dtype=np.uint8)
    mask = np.zeros((ch, cw), dtype=np.uint8)

    x1, y1, x2, y2 = pad, pad, pad + bw, pad + bh
    # Rounded pill sticker body
    r = bh // 2
    for target, col in ((patch, (14, 18, 26)), (mask, 255)):
        cv2.rectangle(target, (x1 + r, y1), (x2 - r, y2), col, -1)
        cv2.circle(target, (x1 + r, y1 + r), r, col, -1)
        cv2.circle(target, (x2 - r, y1 + r), r, col, -1)

    # Crisp colored border ring
    cv2.rectangle(patch, (x1 + r, y1), (x2 - r, y2), accent_bgr, 2)
    cv2.circle(patch, (x1 + r, y1 + r), r, accent_bgr, 2)
    cv2.circle(patch, (x2 - r, y1 + r), r, accent_bgr, 2)

    # Small glowing accent dot + bold label text
    cv2.circle(patch, (x1 + 20, y1 + r), 5, accent_bgr, -1, cv2.LINE_AA)
    cv2.putText(patch, text, (x1 + 32, y1 + pad_y + th), font, scale, (248, 250, 252), thick, cv2.LINE_AA)

    # Apply spring scale + gentle rotation
    M = cv2.getRotationMatrix2D((cw / 2, ch / 2), angle_deg, s)
    rp = cv2.warpAffine(patch, M, (cw, ch), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0))
    rm = cv2.warpAffine(mask, M, (cw, ch), flags=cv2.INTER_LINEAR, borderValue=0)

    # Composite onto main frame cleanly
    x0, y0 = cx - cw // 2, cy - ch // 2
    fx1, fy1 = max(0, x0), max(0, y0)
    fx2, fy2 = min(W, x0 + cw), min(H, y0 + ch)
    if fx2 <= fx1 or fy2 <= fy1:
        return frame

    px1, py1 = fx1 - x0, fy1 - y0
    px2, py2 = px1 + (fx2 - fx1), py1 + (fy2 - fy1)
    a = (rm[py1:py2, px1:px2].astype(np.float32) / 255.0)[..., None] * 0.92
    roi = frame[fy1:fy2, fx1:fx2].astype(np.float32)
    out = frame.copy()
    out[fy1:fy2, fx1:fx2] = (rp[py1:py2, px1:px2].astype(np.float32) * a + roi * (1.0 - a)).astype(np.uint8)
    return out


def draw_label(frame: np.ndarray, num: str, title: str, sub: str, alpha: float) -> np.ndarray:
    if alpha <= 0.02:
        return frame
    out = frame.copy()
    ov = frame.copy()
    y_top, y_bot = H - 134, H - 52
    cv2.rectangle(ov, (0, y_top), (520, y_bot), (6, 8, 12), -1)
    cv2.addWeighted(ov, 0.48 * alpha, out, 1.0 - 0.48 * alpha, 0, out)
    gold = (79, 168, 212)
    cv2.line(out, (44, y_top + 16), (44, y_bot - 14), gold, 3, cv2.LINE_AA)
    cv2.putText(out, f"{num} // {sub}", (60, y_top + 30), cv2.FONT_HERSHEY_SIMPLEX, 0.42, gold, 1, cv2.LINE_AA)
    cv2.putText(out, title, (60, y_top + 62), cv2.FONT_HERSHEY_SIMPLEX, 0.84, (248, 248, 248), 2, cv2.LINE_AA)
    return out


def draw_title_card(t_norm: float) -> np.ndarray:
    frame = np.full((H, W, 3), (8, 9, 12), dtype=np.uint8)
    a = min(1.0, t_norm * 3.0) * (1.0 - max(0.0, (t_norm - 0.72) / 0.28))
    cw = (int(248 * a), int(248 * a), int(248 * a))
    cg = (int(79 * a), int(168 * a), int(212 * a))
    cs = (int(165 * a), int(170 * a), int(180 * a))
    cv2.putText(frame, "STARKVERSE  //  MALIBU POINT 10880", (392, 320), cv2.FONT_HERSHEY_SIMPLEX, 0.52, cg, 1, cv2.LINE_AA)
    cv2.putText(frame, "STAR MANSION", (352, 388), cv2.FONT_HERSHEY_SIMPLEX, 1.9, cw, 4, cv2.LINE_AA)
    cv2.putText(frame, "2.0.1a  ARCHITECTURAL REBUILD", (426, 428), cv2.FONT_HERSHEY_SIMPLEX, 0.48, cs, 1, cv2.LINE_AA)
    return frame


def synthesize_punchy_beat(wav_path: Path, bpm: float = 96.0):
    """Generates a clean, royalty-free punchy hip-hop/industrial groove synced to 30.0s."""
    n_samples = int(DURATION * SR)
    mix = np.zeros(n_samples, dtype=np.float32)
    beat_sec = 60.0 / bpm
    rng = np.random.default_rng(10880)

    def add_kick(t0: float, gain: float = 0.85):
        i0 = int(t0 * SR)
        ln = int(0.28 * SR)
        if i0 >= n_samples:
            return
        ln = min(ln, n_samples - i0)
        tt = np.arange(ln, dtype=np.float32) / SR
        freq = 145.0 * np.exp(-26.0 * tt) + 46.0
        phase = 2.0 * np.pi * np.cumsum(freq) / SR
        env = np.exp(-9.5 * tt)
        mix[i0 : i0 + ln] += np.tanh(np.sin(phase) * 1.9) * env * gain

    def add_snare(t0: float, gain: float = 0.42):
        i0 = int(t0 * SR)
        ln = int(0.18 * SR)
        if i0 >= n_samples:
            return
        ln = min(ln, n_samples - i0)
        tt = np.arange(ln, dtype=np.float32) / SR
        noise = rng.standard_normal(ln).astype(np.float32)
        body = np.sin(2.0 * np.pi * 195.0 * tt) * np.exp(-22.0 * tt)
        env = np.exp(-18.0 * tt)
        mix[i0 : i0 + ln] += (noise * 0.65 * env + body * 0.5) * gain

    def add_hat(t0: float, gain: float = 0.12):
        i0 = int(t0 * SR)
        ln = int(0.055 * SR)
        if i0 >= n_samples:
            return
        ln = min(ln, n_samples - i0)
        tt = np.arange(ln, dtype=np.float32) / SR
        noise = rng.standard_normal(ln).astype(np.float32)
        # simple high-pass feel via diff
        hp = np.diff(noise, prepend=0.0)
        env = np.exp(-52.0 * tt)
        mix[i0 : i0 + ln] += hp * env * gain

    def add_bass_stab(t0: float, hz: float, dur: float = 0.42, gain: float = 0.28):
        i0 = int(t0 * SR)
        ln = int(dur * SR)
        if i0 >= n_samples:
            return
        ln = min(ln, n_samples - i0)
        tt = np.arange(ln, dtype=np.float32) / SR
        sig = np.sin(2.0 * np.pi * hz * tt) + 0.35 * np.sin(2.0 * np.pi * hz * 2.0 * tt)
        env = np.minimum(1.0, tt / 0.01) * np.exp(-4.8 * tt)
        mix[i0 : i0 + ln] += np.tanh(sig * 1.4) * env * gain

    # Groovy bass root progression (dark West Coast / punchy minor feel)
    roots = [55.0, 55.0, 61.74, 49.0]  # A1, A1, B1, G1
    t = 0.0
    step = 0
    while t < DURATION - 0.1:
        bar = step // 16
        pos = step % 16
        root = roots[bar % len(roots)]
        if pos in (0, 6, 10):
            add_kick(t, 0.85 if pos == 0 else 0.68)
            add_bass_stab(t, root, 0.36 if pos != 0 else 0.55, 0.32)
        if pos in (4, 12):
            add_snare(t, 0.44)
        if pos % 2 == 0:
            add_hat(t, 0.13 if pos % 4 == 2 else 0.08)
        elif pos == 15:
            add_hat(t, 0.09)
        t += beat_sec / 4.0
        step += 1

    # Soft fade-in (0.4s) & fade-out (1.0s)
    fi = int(0.4 * SR)
    fo = int(1.0 * SR)
    mix[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)
    mix[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)

    # Normalize safely to -1 dBFS
    peak = max(1e-5, float(np.max(np.abs(mix))))
    pcm = (np.clip(mix / peak * 0.86, -1.0, 1.0) * 32767.0).astype(np.int16)

    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def main():
    # 9 clean, rock-steady scenes (REMOVED redundant second Hall of Armor scene!)
    # Each scene has: (file, num, title, sub, sticker_text, sticker_bgr, cx, cy, angle_deg)
    scenes = [
        ("m3_blender_exterior_assembled.png", "01", "MALIBU EXTERIOR",    "CLIFFSIDE ESTATE",       "  10880 MALIBU",    (79, 168, 212),  980, 150, -3.5),
        ("exterior_daytime.png",              "02", "TERRACE & OCEAN",    "DAYLIGHT ELEVATION",     "  DAYLIGHT MODE",   (232, 200, 0),   270, 155,  2.8),
        ("exterior_nighttime.png",            "03", "NIGHT STEALTH",      "ARCHITECTURAL LIGHTING", "  NIGHT ILLUM",     (255, 169, 66),  990, 160, -2.5),
        ("m4_blender_living_area.png",        "04", "LIVING ROTUNDA",     "MAIN FLOOR LOUNGE",      "  MARBLE ROTUNDA",  (79, 168, 212),  290, 148, -2.2),
        ("main_living_area.png",              "05", "OCEANFRONT LOUNGE",  "FLOOR-TO-CEILING GLASS", "  PACIFIC VIEW",    (232, 200, 0),   985, 152,  3.0),
        ("m4_blender_hall_of_armor.png",      "06", "HALL OF ARMOR",      "SUB-LEVEL VAULT",        "  MK II - MK VI",   (255, 196, 56),  980, 152, -3.2),
        ("workshop.png",                      "07", "WORKSHOP & HUB",     "R&D ENGINEERING BAY",    "  SUIT HUB MK42",   (66, 169, 255),  290, 152,  2.4),
        ("garage.png",                        "08", "UNDERGROUND GARAGE", "VEHICLE VAULT",          "  COLLISION READY", (154, 214, 48),  975, 152, -2.8),
        ("jarvis_laboratory.png",             "09", "J.A.R.V.I.S. LAB",   "AI & MEDICAL SUITE",     "  MIND STONE LAB",  (79, 168, 212),  290, 152, -2.6),
    ]

    intro_frames = 36   # 1.2s clean title card
    xfade = 12          # 0.4s crisp crossfade
    outro_fade = 22     # 0.73s fade to black
    n = len(scenes)
    remaining = TARGET_FRAMES - intro_frames
    stride = (remaining - xfade) // n
    clip_len = stride + xfade

    tmp_raw = OUT_MP4.with_suffix(".raw.mp4")
    tmp_wav = OUT_MP4.with_suffix(".wav")
    writer = cv2.VideoWriter(str(tmp_raw), cv2.VideoWriter_fourcc(*"mp4v"), FPS, (W, H))

    written = 0
    for i in range(intro_frames):
        writer.write(draw_title_card(i / max(1, intro_frames - 1)))
        written += 1

    prev_tail = None
    for ci, (fname, num, title, sub, st_text, st_col, sx, sy, sang) in enumerate(scenes):
        img = cv2.imread(str(SHOTS / fname))
        if img is None:
            raise FileNotFoundError(SHOTS / fname)

        cur_tail = []
        for i in range(clip_len):
            # Strictly rock-steady frame (ultra-gentle 1.00 -> 1.03 zoom, ZERO shaking!)
            zoom = 1.00 + 0.03 * (i / max(1, clip_len - 1))
            fr = fit_steady(img, zoom)
            fr = cine_grade(fr)

            cap_a = 1.0
            if i < 10:
                cap_a = i / 10.0
            elif i > clip_len - 14:
                cap_a = max(0.0, (clip_len - i) / 14.0)
            fr = draw_label(fr, num, title, sub, cap_a)

            # Animated pop-in sticker badge ("stickon") after frame 12!
            if 10 <= i <= clip_len - 10:
                st_t = (i - 10) / 16.0
                fr = draw_sticker(fr, st_text.strip(), st_col, sx, sy, sang, st_t)

            if ci == 0 and i < 10:
                fr = (fr.astype(np.float32) * (i / 10.0)).astype(np.uint8)
            if ci == n - 1 and i >= clip_len - outro_fade:
                k = (clip_len - 1 - i) / max(1, outro_fade - 1)
                fr = (fr.astype(np.float32) * k).astype(np.uint8)

            if ci > 0 and i < xfade:
                w = (i + 1) / (xfade + 1)
                writer.write(cv2.addWeighted(prev_tail[i], 1.0 - w, fr, w, 0))
                written += 1
            elif ci < n - 1 and i >= clip_len - xfade:
                cur_tail.append(fr)
            else:
                writer.write(fr)
                written += 1

        prev_tail = cur_tail

    black = np.zeros((H, W, 3), dtype=np.uint8)
    while written < TARGET_FRAMES:
        writer.write(black)
        written += 1
    writer.release()

    # Generate punchy royalty-free groove & mux cleanly with H.264 video
    synthesize_punchy_beat(tmp_wav, bpm=96.0)
    cmd = [
        "ffmpeg", "-y",
        "-i", str(tmp_raw),
        "-i", str(tmp_wav),
        "-c:v", "libx264", "-preset", "medium", "-crf", "22", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k", "-shortest",
        "-movflags", "+faststart",
        str(OUT_MP4),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    tmp_raw.unlink(missing_ok=True)
    tmp_wav.unlink(missing_ok=True)
    if res.returncode != 0:
        raise RuntimeError(res.stderr[-400:])

    sz_mb = OUT_MP4.stat().st_size / (1024 * 1024)
    print(f"BUILT {OUT_MP4.name} | frames={written} ({written/FPS:.2f}s) | size={sz_mb:.2f} MB (with punchy beat audio)")


if __name__ == "__main__":
    main()
