"use client";

import { useEffect, useRef, useState } from "react";
import { useProgress } from "@react-three/drei";
import { useMansionStore } from "@/stores/useMansionStore";
import { playJarvisClip } from "@/interaction/jarvisAudio";

async function enterFullscreenLandscape() {
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    if (!document.fullscreenElement) {
      if (docEl.requestFullscreen) await docEl.requestFullscreen();
      else if (docEl.webkitRequestFullscreen) await docEl.webkitRequestFullscreen();
    }
  } catch {
    // Fullscreen optional on browsers that disallow it
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (type: string) => Promise<void>;
    };
    await orientation?.lock?.("landscape");
  } catch {
    // Orientation lock optional (e.g. iOS Safari or desktop)
  }
}

export function StarkLoadingScreen() {
  const { active, progress, loaded, total, item } = useProgress();
  const entered = useMansionStore((s) => s.entered);
  const setEntered = useMansionStore((s) => s.setEntered);
  const colliderReady = useMansionStore((s) => s.colliderReady);
  const isTouchDevice = useMansionStore((s) => s.isTouchDevice);

  const [isPortrait, setIsPortrait] = useState(false);
  const [settled, setSettled] = useState(false);
  const [allowBypass, setAllowBypass] = useState(false);
  const lastLoadedRef = useRef({ loaded: 0, ts: Date.now() });

  // Track device orientation so Android users always get prompted into landscape
  useEffect(() => {
    const check = () => setIsPortrait(window.innerHeight > window.innerWidth);
    check();
    window.addEventListener("resize", check);
    window.addEventListener("orientationchange", check);
    return () => {
      window.removeEventListener("resize", check);
      window.removeEventListener("orientationchange", check);
    };
  }, []);

  // Track last time `loaded` actually advanced so we never get stuck on a stalled counter
  useEffect(() => {
    if (loaded !== lastLoadedRef.current.loaded) {
      lastLoadedRef.current = { loaded, ts: Date.now() };
    }
  }, [loaded]);

  // Bulletproof completion gate:
  // 1) Immediate clean completion once colliderReady && (!active && (progress >= 99 || loaded >= total))
  // 2) Idle-settle detector: if colliderReady && progress stalled for >= 3s, unlock READY
  // 3) Hard safety cap: after 12s with colliderReady, always unlock so user is NEVER stuck
  // 4) After 5s with colliderReady, show an optional "Enter Now" bypass link
  useEffect(() => {
    if (entered) return;

    if (!colliderReady) {
      setSettled(false);
      setAllowBypass(false);
      return;
    }

    const doneCleanly =
      !active && (progress >= 99 || (total > 0 && loaded >= total));
    if (doneCleanly) {
      const t = setTimeout(() => setSettled(true), 350);
      return () => clearTimeout(t);
    }

    const startTs = Date.now();
    const interval = setInterval(() => {
      const now = Date.now();
      const idleMs = now - lastLoadedRef.current.ts;
      const elapsedMs = now - startTs;
      if (elapsedMs >= 5000) {
        setAllowBypass(true);
      }
      if (idleMs >= 3200 || elapsedMs >= 12000) {
        setSettled(true);
        clearInterval(interval);
      }
    }, 350);

    return () => clearInterval(interval);
  }, [active, progress, loaded, total, colliderReady, entered]);

  const rawPct =
    total > 0 ? Math.max(progress, (loaded / total) * 100) : progress;
  const pct = Math.round(
    settled ? 100 : Math.min(99, Math.max(colliderReady ? 15 : 5, rawPct))
  );
  const shortItem = item
    ? item.split("/").pop()
    : colliderReady
      ? "Finalizing scene shaders"
      : "Loading physics collider";

  const handleEnter = async () => {
    if (isTouchDevice) {
      await enterFullscreenLandscape();
    }
    playJarvisClip("welcomehome.wav");
    setEntered(true);
  };

  // After entering: if Android rotates back to portrait, show sleek rotate prompt
  if (entered) {
    if (isTouchDevice && isPortrait) {
      return (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-stark-bg/95 p-6 text-center backdrop-blur-md">
          <div className="stark-panel max-w-sm rounded-md px-8 py-7">
            <div className="mb-2 font-mono text-[11px] tracking-[0.28em] text-stark-cyan">
              LANDSCAPE RECOMMENDED
            </div>
            <h2 className="mb-2 text-xl font-semibold tracking-wider text-stark-text">
              ROTATE YOUR DEVICE
            </h2>
            <p className="mb-5 text-xs leading-relaxed text-stark-text/70">
              Star Mansion is optimized for horizontal fullscreen exploration with dual touch controls.
            </p>
            <button
              type="button"
              onClick={enterFullscreenLandscape}
              className="rounded border border-stark-cyan bg-stark-cyan/20 px-5 py-2.5 font-mono text-[11px] font-semibold tracking-[0.18em] text-stark-text"
            >
              LOCK LANDSCAPE
            </button>
          </div>
        </div>
      );
    }
    return null;
  }

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex flex-col items-center justify-center bg-stark-bg/85 p-5 backdrop-blur-md">
      <div className="stark-panel flex w-full max-w-lg flex-col items-center rounded-md px-7 py-8 text-center sm:px-10 sm:py-9">
        <div className="mb-2 font-mono text-[11px] tracking-[0.35em] text-stark-cyan">
          STARKVERSE // MALIBU POINT 10880
        </div>
        <h1 className="mb-2 text-2xl font-semibold tracking-[0.14em] text-stark-text sm:text-3xl">
          STAR MANSION
        </h1>
        <p className="mb-6 text-xs leading-relaxed text-stark-text/70 sm:text-sm">
          {settled
            ? isTouchDevice
              ? "All systems online. Opens in fullscreen landscape with dual touch controls."
              : "All 3D geometry, supercars, shaders, and physics are loaded and ready."
            : "Loading 3D mansion geometry, supercars, textures, and collision physics..."}
        </p>

        {/* Live 0% → 100% Loading Bar */}
        <div className="mb-6 w-full text-left">
          <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] tracking-[0.22em]">
            <span className={settled ? "text-stark-success" : "text-stark-cyan"}>
              {settled ? "SYSTEMS ONLINE — READY" : "LOADING ASSETS"}
            </span>
            <span className={settled ? "text-stark-success" : "text-stark-text"}>{pct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-stark-bg/90 ring-1 ring-white/10">
            <div
              className={`h-full transition-all duration-300 ${
                settled
                  ? "bg-gradient-to-r from-emerald-400 to-stark-cyan"
                  : "bg-gradient-to-r from-stark-cyan to-stark-blue"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-stark-text/55">
            <span className="max-w-[70%] truncate">{settled ? "Ready to enter" : shortItem}</span>
            <span>
              {loaded}/{total || loaded}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={!settled}
          onClick={handleEnter}
          className={`w-full rounded border px-8 py-3 font-mono text-xs font-semibold tracking-[0.24em] transition sm:w-auto ${
            settled
              ? "cursor-pointer border-stark-cyan/90 bg-stark-cyan/20 text-stark-text hover:bg-stark-cyan hover:text-stark-bg"
              : "cursor-not-allowed border-white/15 bg-white/5 text-stark-text/40"
          }`}
        >
          {settled
            ? isTouchDevice
              ? "ENTER MANSION (LANDSCAPE)"
              : "ENTER MANSION (FPS)"
            : `PREPARING... ${pct}%`}
        </button>

        {!settled && allowBypass && (
          <button
            type="button"
            onClick={handleEnter}
            className="mt-3 font-mono text-[11px] tracking-wider text-stark-cyan/85 underline underline-offset-4 hover:text-stark-cyan"
          >
            Enter now while remaining props finish streaming →
          </button>
        )}

        {isTouchDevice && isPortrait && settled && (
          <div className="mt-3 font-mono text-[10px] tracking-wider text-stark-amber">
            Tip: Tap above to automatically switch into fullscreen landscape.
          </div>
        )}
      </div>
    </div>
  );
}
