"use client";

import { useEffect, useState } from "react";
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

  // Wait for ALL initial assets to actually finish loading + Rapier collider registered
  useEffect(() => {
    if (!colliderReady) {
      setSettled(false);
      return;
    }
    if (!active && progress >= 100) {
      const t = setTimeout(() => setSettled(true), 450);
      return () => clearTimeout(t);
    }
    if (active) {
      setSettled(false);
    }
  }, [active, progress, colliderReady]);

  // Safety timeout if browser already cached everything with total===0
  useEffect(() => {
    if (colliderReady && !active && total === 0) {
      const t = setTimeout(() => setSettled(true), 800);
      return () => clearTimeout(t);
    }
  }, [colliderReady, active, total]);

  const pct = Math.round(
    settled ? 100 : Math.min(99, Math.max(colliderReady ? 12 : 4, progress * 0.96))
  );
  const shortItem = item ? item.split("/").pop() : colliderReady ? "Finalizing scene shaders" : "Loading physics collider";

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

  // Full-screen Loading Gate before entry — unlocks ONLY when 100% loaded!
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
            : "Loading full 3D mansion geometry, supercars, textures, and collision physics..."}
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
          onClick={async () => {
            if (isTouchDevice) {
              await enterFullscreenLandscape();
            }
            playJarvisClip("welcomehome.wav");
            setEntered(true);
          }}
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

        {isTouchDevice && isPortrait && settled && (
          <div className="mt-3 font-mono text-[10px] tracking-wider text-stark-amber">
            Tip: Tap above to automatically switch into fullscreen landscape.
          </div>
        )}
      </div>
    </div>
  );
}
