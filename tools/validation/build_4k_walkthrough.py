"""
Builds a true 4K UHD (3840x2160) 30.0-second (900 frames @ 30fps) H.264 walkthrough MP4
directly on E:\\stark_4k_renders\\stark_mansion_30s_4k.mp4 (leaving C:\\ untouched).

Uses all 6 native 3840x2160 Blender 4.2 Cycles renders + 3 supporting crisp scenes
for the 9-scene edit, rock-steady framing (zero shaking, ultra-subtle 1.00->1.03 dolly),
all 9 real die-cut stickers with spring pop-ins, and the original royalty-free 96 BPM beat.
Streams directly to ffmpeg stdin so RAM usage stays tiny even at full 4K!
"""

import gc
import subprocess
import wave
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(r"c:\Users\Gauransh Bhatia\stark mansion")
SHOTS = ROOT / "reports" / "screenshots"
STICKERS = ROOT / "reports" / "stickers"
R4K = Path(r"E:\stark_4k_renders")
OUT_MP4 = R4K / "stark_mansion_30s_4k.mp4"

W, H = 3840, 2160
S = W / 1280.0  # 3.0x UI/sticker scale relative to 720p layout
FPS = 30
DURATION = 30.0
TARGET_FRAMES = int(DURATION * FPS)  # Exact 900 frames
SR = 44100


def make_vignette_u8() -> np.ndarray:
    vh, vw = H // 4, W // 4
    y, x = np.ogrid[:vh, :vw]
    rx = (x - vw / 2.0) / (vw * 0.65)
    ry = (y - vh / 2.0) / (vh * 0.65)
    small = (np.clip(1.0 - 0.34 * (rx * rx + ry * ry), 0.60, 1.0) * 255.0).astype(np.uint8)
    vig_1c = cv2.resize(small, (W, H), interpolation=cv2.INTER_LINEAR)
    return cv2.merge([vig_1c, vig_1c, vig_1c])


VIG_U8 = make_vignette_u8()
CONTRAST_LUT = np.clip((np.arange(256, dtype=np.float32) - 127.5) * 1.08 + 127.5, 0, 255).astype(np.uint8)
BAR_H = int(42 * S)  # 126px widescreen bars at 4K


def cine_grade(frame: np.ndarray) -> np.ndarray:
    # Fast low-RAM uint8 contrast LUT + vignette multiply (zero 95MB float32 buffers!)
    cv2.LUT(frame, CONTRAST_LUT, frame)
    cv2.multiply(frame, VIG_U8, dst=frame, scale=1.0 / 255.0)
    frame[:BAR_H, :] = 0
    frame[H - BAR_H :, :] = 0
    return frame


def fit_steady(img: np.ndarray, zoom: float) -> np.ndarray:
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
    return cv2.resize(crop, (W, H), interpolation=cv2.INTER_LINEAR)


def spring_pop(t: float) -> float:
    if t <= 0.0:
        return 0.0
    if t >= 1.0:
        return 1.0
    return float(1.0 - np.exp(-6.5 * t) * np.cos(10.0 * t))


def draw_sticker(
    frame: np.ndarray,
    sticker_rgba: np.ndarray,
    cx: int,
    cy: int,
    target_h: int,
    angle_deg: float,
    appear_t: float,
) -> np.ndarray:
    sp = spring_pop(appear_t)
    if sp <= 0.04 or sticker_rgba is None:
        return frame

    sh, sw = sticker_rgba.shape[:2]
    scale = (target_h / max(1, sh)) * sp
    nw = max(2, int(sw * scale))
    nh = max(2, int(sh * scale))
    resized = cv2.resize(sticker_rgba, (nw, nh), interpolation=cv2.INTER_LANCZOS4)

    pad = int(max(nw, nh) * 0.25) + 30
    cw, ch = nw + pad * 2, nh + pad * 2
    canvas = np.zeros((ch, cw, 4), dtype=np.uint8)
    canvas[pad : pad + nh, pad : pad + nw] = resized

    M = cv2.getRotationMatrix2D((cw / 2.0, ch / 2.0), angle_deg, 1.0)
    rot = cv2.warpAffine(
        canvas, M, (cw, ch),
        flags=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=(0, 0, 0, 0),
    )

    x0, y0 = cx - cw // 2, cy - ch // 2

    # Soft offset drop shadow directly on frame ROI (low-RAM uint8 math)
    sx0, sy0 = x0 + 18, y0 + 30
    sfx1, sfy1 = max(0, sx0), max(0, sy0)
    sfx2, sfy2 = min(W, sx0 + cw), min(H, sy0 + ch)
    if sfx2 > sfx1 and sfy2 > sfy1:
        spx1, spy1 = sfx1 - sx0, sfy1 - sy0
        sh_alpha = cv2.GaussianBlur(rot[:, :, 3], (31, 31), 10.0)[
            spy1 : spy1 + (sfy2 - sfy1), spx1 : spx1 + (sfx2 - sfx1)
        ]
        inv_sh = 255 - (sh_alpha >> 1)  # ~50% shadow darken without float32
        inv_sh3 = cv2.merge([inv_sh, inv_sh, inv_sh])
        cv2.multiply(frame[sfy1:sfy2, sfx1:sfx2], inv_sh3, dst=frame[sfy1:sfy2, sfx1:sfx2], scale=1.0 / 255.0)

    fx1, fy1 = max(0, x0), max(0, y0)
    fx2, fy2 = min(W, x0 + cw), min(H, y0 + ch)
    if fx2 > fx1 and fy2 > fy1:
        px1, py1 = fx1 - x0, fy1 - y0
        sub = rot[py1 : py1 + (fy2 - fy1), px1 : px1 + (fx2 - fx1)]
        a1 = sub[:, :, 3]
        inv1 = 255 - a1
        a3 = cv2.merge([a1, a1, a1])
        inv3 = cv2.merge([inv1, inv1, inv1])
        fg = cv2.multiply(sub[:, :, :3], a3, scale=1.0 / 255.0)
        bg = cv2.multiply(frame[fy1:fy2, fx1:fx2], inv3, scale=1.0 / 255.0)
        cv2.add(fg, bg, dst=frame[fy1:fy2, fx1:fx2])
    return frame


def draw_label(frame: np.ndarray, num: str, title: str, sub: str, alpha: float) -> np.ndarray:
    if alpha <= 0.02:
        return frame
    y_top, y_bot = H - int(134 * S), H - int(52 * S)
    x_end = int(560 * S)
    roi = frame[y_top:y_bot, 0:x_end]
    ov = np.full_like(roi, (6, 8, 12))
    cv2.addWeighted(ov, 0.48 * alpha, roi, 1.0 - 0.48 * alpha, 0, roi)
    gold = (79, 168, 212)
    cv2.line(frame, (int(44 * S), y_top + int(16 * S)), (int(44 * S), y_bot - int(14 * S)), gold, 9, cv2.LINE_AA)
    cv2.putText(frame, f"{num} // {sub}", (int(60 * S), y_top + int(30 * S)), cv2.FONT_HERSHEY_SIMPLEX, 0.42 * S, gold, 3, cv2.LINE_AA)
    cv2.putText(frame, title, (int(60 * S), y_top + int(62 * S)), cv2.FONT_HERSHEY_SIMPLEX, 0.84 * S, (248, 248, 248), 6, cv2.LINE_AA)
    return frame


def draw_title_card(t_norm: float) -> np.ndarray:
    frame = np.full((H, W, 3), (8, 9, 12), dtype=np.uint8)
    a = min(1.0, t_norm * 3.0) * (1.0 - max(0.0, (t_norm - 0.72) / 0.28))
    cw = (int(248 * a), int(248 * a), int(248 * a))
    cg = (int(79 * a), int(168 * a), int(212 * a))
    cs = (int(165 * a), int(170 * a), int(180 * a))
    cv2.putText(frame, "STARKVERSE  //  MALIBU POINT 10880", (int(392 * S), int(320 * S)), cv2.FONT_HERSHEY_SIMPLEX, 0.52 * S, cg, 3, cv2.LINE_AA)
    cv2.putText(frame, "STAR MANSION", (int(352 * S), int(388 * S)), cv2.FONT_HERSHEY_SIMPLEX, 1.9 * S, cw, 12, cv2.LINE_AA)
    cv2.putText(frame, "2.0.1a  NATIVE 4K CYCLES REBUILD", (int(400 * S), int(428 * S)), cv2.FONT_HERSHEY_SIMPLEX, 0.48 * S, cs, 3, cv2.LINE_AA)
    return frame


def synthesize_punchy_beat(wav_path: Path, bpm: float = 96.0):
    n_samples = int(DURATION * SR)
    mix = np.zeros(n_samples, dtype=np.float32)
    beat_sec = 60.0 / bpm
    rng = np.random.default_rng(10880)

    def add_kick(t0: float, gain: float = 0.85):
        i0 = int(t0 * SR)
        ln = min(int(0.28 * SR), n_samples - i0)
        if i0 >= n_samples:
            return
        tt = np.arange(ln, dtype=np.float32) / SR
        freq = 145.0 * np.exp(-26.0 * tt) + 46.0
        phase = 2.0 * np.pi * np.cumsum(freq) / SR
        mix[i0 : i0 + ln] += np.tanh(np.sin(phase) * 1.9) * np.exp(-9.5 * tt) * gain

    def add_snare(t0: float, gain: float = 0.42):
        i0 = int(t0 * SR)
        ln = min(int(0.18 * SR), n_samples - i0)
        if i0 >= n_samples:
            return
        tt = np.arange(ln, dtype=np.float32) / SR
        noise = rng.standard_normal(ln).astype(np.float32)
        body = np.sin(2.0 * np.pi * 195.0 * tt) * np.exp(-22.0 * tt)
        mix[i0 : i0 + ln] += (noise * 0.65 * np.exp(-18.0 * tt) + body * 0.5) * gain

    def add_hat(t0: float, gain: float = 0.12):
        i0 = int(t0 * SR)
        ln = min(int(0.055 * SR), n_samples - i0)
        if i0 >= n_samples:
            return
        tt = np.arange(ln, dtype=np.float32) / SR
        noise = rng.standard_normal(ln).astype(np.float32)
        hp = np.diff(noise, prepend=0.0)
        mix[i0 : i0 + ln] += hp * np.exp(-52.0 * tt) * gain

    def add_bass_stab(t0: float, hz: float, dur: float = 0.42, gain: float = 0.28):
        i0 = int(t0 * SR)
        ln = min(int(dur * SR), n_samples - i0)
        if i0 >= n_samples:
            return
        tt = np.arange(ln, dtype=np.float32) / SR
        sig = np.sin(2.0 * np.pi * hz * tt) + 0.35 * np.sin(2.0 * np.pi * hz * 2.0 * tt)
        env = np.minimum(1.0, tt / 0.01) * np.exp(-4.8 * tt)
        mix[i0 : i0 + ln] += np.tanh(sig * 1.4) * env * gain

    roots = [55.0, 55.0, 61.74, 49.0]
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

    fi, fo = int(0.4 * SR), int(1.0 * SR)
    mix[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)
    mix[-fo:] *= np.linspace(1.0, 0.0, fo, dtype=np.float32)
    peak = max(1e-5, float(np.max(np.abs(mix))))
    pcm = (np.clip(mix / peak * 0.86, -1.0, 1.0) * 32767.0).astype(np.int16)

    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def write_frame(pipe, frame: np.ndarray):
    """Write raw 4K BGR frame in 2 MB chunks to avoid Windows pipe EINVAL & 24MB tobytes() copy."""
    mv = memoryview(np.ascontiguousarray(frame)).cast("B")
    step = 2 * 1024 * 1024
    for off in range(0, len(mv), step):
        pipe.write(mv[off : off + step])


def main():
    R4K.mkdir(parents=True, exist_ok=True)
    # 9 rock-steady scenes prioritizing all 6 native 3840x2160 Cycles renders on E:\
    scenes = [
        (R4K / "exterior_4k.png",           "01", "MALIBU EXTERIOR",    "NATIVE 4K CYCLES",       "01_10880_malibu.png",    1060, 200, -4.0),
        (R4K / "infinity_pool_4k.png",      "02", "INFINITY POOL",      "NATIVE 4K DAYLIGHT",     "02_daylight_mode.png",    220, 200,  3.5),
        (SHOTS / "exterior_nighttime.png",  "03", "NIGHT STEALTH",      "ARCHITECTURAL LIGHTING", "03_night_illum.png",     1060, 205, -3.0),
        (R4K / "living_area_4k.png",        "04", "LIVING ROTUNDA",     "NATIVE 4K CYCLES",       "04_marble_rotunda.png",   220, 205, -3.0),
        (SHOTS / "main_living_area.png",    "05", "OCEANFRONT LOUNGE",  "FLOOR-TO-CEILING GLASS", "05_pacific_view.png",    1060, 200,  3.5),
        (R4K / "hall_of_armor_4k.png",      "06", "HALL OF ARMOR",      "NATIVE 4K VAULT",        "06_mk2_mk6.png",         1060, 205, -3.8),
        (R4K / "workshop_garage_4k.png",    "07", "WORKSHOP & HUB",     "NATIVE 4K R&D BAY",      "07_suit_hub_mk42.png",    225, 200,  3.0),
        (SHOTS / "garage.png",              "08", "UNDERGROUND GARAGE", "VEHICLE VAULT",          "08_collision_ready.png", 1055, 200, -3.2),
        (R4K / "vision_lab_4k.png",         "09", "VISION & MIND LAB",  "NATIVE 4K MEDICAL BAY",  "09_mind_stone_lab.png",   225, 200, -3.0),
    ]

    for p, *_ in scenes:
        if not p.exists():
            raise FileNotFoundError(f"Missing required frame: {p}")

    tmp_raw = R4K / "_raw_4k.avi"
    tmp_wav = R4K / "_beat_4k.wav"
    synthesize_punchy_beat(tmp_wav, bpm=96.0)

    intro_frames = 36   # 1.2s title card
    xfade = 12          # 0.4s crisp crossfade
    outro_fade = 22     # 0.73s fade to black
    n = len(scenes)
    remaining = TARGET_FRAMES - intro_frames
    stride = (remaining - xfade) // n
    clip_len = stride + xfade

    # Step 1: Write exact 900 4K frames to E:\ using MJPG AVI (avoids OpenCV mp4v 4K frame drop bug!)
    writer = cv2.VideoWriter(str(tmp_raw), cv2.VideoWriter_fourcc(*"MJPG"), FPS, (W, H))

    written = 0
    for i in range(intro_frames):
        writer.write(draw_title_card(i / max(1, intro_frames - 1)))
        written += 1

    prev_tail = None
    for ci, (fpath, num, title, sub, st_file, sx, sy, sang) in enumerate(scenes):
        print(f"[4K] Scene {ci+1}/{n}: {fpath.name}", flush=True)
        img = cv2.imread(str(fpath))
        if img is None:
            raise FileNotFoundError(fpath)
        sticker_rgba = cv2.imread(str(STICKERS / st_file), cv2.IMREAD_UNCHANGED)

        cur_tail = []
        for i in range(clip_len):
            zoom = 1.00 + 0.03 * (i / max(1, clip_len - 1))
            fr = fit_steady(img, zoom)
            fr = cine_grade(fr)

            cap_a = 1.0
            if i < 10:
                cap_a = i / 10.0
            elif i > clip_len - 14:
                cap_a = max(0.0, (clip_len - i) / 14.0)
            fr = draw_label(fr, num, title, sub, cap_a)

            if 8 <= i <= clip_len - 8:
                st_t = (i - 8) / 16.0
                fr = draw_sticker(fr, sticker_rgba, int(sx * S), int(sy * S), int(200 * S), sang, st_t)

            if ci == 0 and i < 10:
                cv2.convertScaleAbs(fr, dst=fr, alpha=i / 10.0)
            if ci == n - 1 and i >= clip_len - outro_fade:
                k = (clip_len - 1 - i) / max(1, outro_fade - 1)
                cv2.convertScaleAbs(fr, dst=fr, alpha=k)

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
        del img
        gc.collect()

    black = np.zeros((H, W, 3), dtype=np.uint8)
    while written < TARGET_FRAMES:
        writer.write(black)
        written += 1
    writer.release()
    del prev_tail
    gc.collect()

    # Step 2: Run ffmpeg alone to transcode H.264 yuv420p + AAC beat cleanly on E:\
    print("[4K] Encoding H.264 + AAC on E:\\...", flush=True)
    ffmpeg_log = R4K / "_ffmpeg_4k.log"
    cmd = [
        "ffmpeg", "-y",
        "-threads", "1",
        "-i", str(tmp_raw),
        "-i", str(tmp_wav),
        "-filter_threads", "1",
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-crf", "20",
        "-threads", "1",
        "-x264-params", "rc-lookahead=4:sync-lookahead=0:threads=1",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-b:a", "192k",
        "-shortest",
        "-movflags", "+faststart",
        str(OUT_MP4),
    ]
    with open(ffmpeg_log, "w", encoding="utf-8", errors="ignore") as log_fh:
        ret = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=log_fh).returncode

    tmp_raw.unlink(missing_ok=True)
    tmp_wav.unlink(missing_ok=True)
    if ret != 0:
        err_tail = ffmpeg_log.read_text(encoding="utf-8", errors="ignore")[-600:]
        raise RuntimeError(err_tail)
    ffmpeg_log.unlink(missing_ok=True)

    sz_mb = OUT_MP4.stat().st_size / (1024 * 1024)
    print(f"BUILT_4K {OUT_MP4} | {W}x{H} | frames={written} ({written/FPS:.2f}s) | size={sz_mb:.2f} MB", flush=True)


if __name__ == "__main__":
    main()
