"use client";

import {
  type CameraPreset,
  type GraphicsPreset,
  type TimeOfDay,
  useMansionStore,
} from "@/stores/useMansionStore";
import { playJarvisClip } from "@/interaction/jarvisAudio";
import { useInteractionStore } from "@/stores/useInteractionStore";
import { MobileTouchControls } from "@/ui/MobileTouchControls";

const LOCATIONS: { id: CameraPreset; label: string }[] = [
  { id: "living", label: "Living Room" },
  { id: "trophy", label: "Trophy Suite" },
  { id: "hall_of_armor", label: "Hall of Armor" },
  { id: "suit_hub", label: "Suit Hub MK42" },
  { id: "vision_lab", label: "Vision Lab" },
  { id: "jarvis_lounge", label: "JARVIS Lounge" },
  { id: "terrace", label: "Infinity Pool" },
  { id: "statue", label: "Statue Plaza" },
  { id: "tennis", label: "Tennis Court" },
  { id: "driveway", label: "Courtyard" },
];

const TIMES: { id: TimeOfDay; label: string }[] = [
  { id: "day", label: "Day" },
  { id: "sunset", label: "Sunset" },
  { id: "night", label: "Night" },
];

const PRESETS: GraphicsPreset[] = ["LOW", "MEDIUM", "HIGH", "ULTRA"];

export function StarkHUD() {
  const {
    entered,
    setEntered,
    toggleSettings,
    pointerLocked,
    flashlightOn,
    isTouchDevice,
    locationLabel,
    timeOfDay,
    setTimeOfDay,
    graphicsPreset,
    setGraphicsPreset,
    cameraPreset,
    selectCameraPreset,
    showStats,
    toggleStats,
    fps,
    drawCalls,
    triangles,
  } = useMansionStore();

  const { audioMuted, toggleAudioMuted, setJarvisOpen } = useInteractionStore();

  // Entry & full-load gate is handled by StarkLoadingScreen (waits until 100% loaded!)
  if (!entered) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
      <MobileTouchControls />
      {/* Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-4">
        <div className="stark-panel pointer-events-auto rounded px-3 py-1.5 sm:px-4 sm:py-2">
          <div className="font-mono text-[10px] tracking-[0.24em] text-stark-cyan">
            STARKVERSE // {locationLabel}
          </div>
          {!isTouchDevice && (
            <div className="mt-0.5 text-xs text-stark-text/85">
              {pointerLocked ? (
                <span className="font-mono text-[11px]">
                  WASD Move • Shift Run • Space Jump • E Interact • F Lamp ({flashlightOn ? "ON" : "OFF"}) • ESC Unlock
                </span>
              ) : (
                <span className="font-mono text-[11px] text-stark-cyan">
                  Click viewport to lock mouse • WASD Move • E Interact • F Lamp
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setJarvisOpen(true)}
            className="stark-panel pointer-events-auto rounded px-3 py-1.5 font-mono text-[11px] font-semibold tracking-wider text-stark-cyan transition hover:bg-stark-cyan hover:text-stark-bg"
          >
            J.A.R.V.I.S.
          </button>

          <button
            onClick={toggleSettings}
            className="stark-panel pointer-events-auto rounded px-2.5 py-1.5 font-mono text-[11px] text-stark-text/85 transition hover:border-stark-cyan hover:text-stark-cyan"
          >
            SETTINGS [TAB]
          </button>

          <button
            onClick={toggleAudioMuted}
            className="stark-panel pointer-events-auto rounded px-2.5 py-1.5 font-mono text-[11px] text-stark-text/80 transition hover:border-stark-cyan"
          >
            {audioMuted ? "VOICE: OFF" : "VOICE: ON"}
          </button>

          <div className="stark-panel pointer-events-auto flex items-center gap-3 rounded px-3 py-1.5 font-mono text-[11px]">
            {showStats && (
              <>
                <div>
                  <span className="text-stark-text/50">FPS </span>
                  <span className={fps >= 45 ? "text-stark-success" : "text-stark-amber"}>{fps}</span>
                </div>
                <div>
                  <span className="text-stark-text/50">CALLS </span>
                  <span className="text-stark-text">{drawCalls}</span>
                </div>
                <div>
                  <span className="text-stark-text/50">TRIS </span>
                  <span className="text-stark-text">{Math.round(triangles / 1000)}k</span>
                </div>
              </>
            )}
            <button
              onClick={toggleStats}
              className="text-[10px] tracking-wider text-stark-cyan hover:underline"
            >
              {showStats ? "HIDE" : "STATS"}
            </button>
          </div>
        </div>
      </div>

      {/* Clean FPS Center Reticle */}
      <div className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="h-1.5 w-1.5 rounded-full bg-stark-cyan/80 shadow-[0_0_8px_#00C8E8]" />
      </div>

      {/* Bottom Controls — horizontally scrollable on Android landscape! */}
      <div className="flex flex-nowrap items-end justify-between gap-2 overflow-x-auto sm:flex-wrap sm:gap-3">
        <div className="stark-panel pointer-events-auto flex flex-nowrap items-center gap-1 rounded p-1 sm:flex-wrap sm:p-1.5">
          <span className="shrink-0 px-1.5 font-mono text-[10px] tracking-widest text-stark-cyan">
            GOTO
          </span>
          {LOCATIONS.map((c) => (
            <button
              key={c.id}
              onClick={() => selectCameraPreset(c.id)}
              className={`shrink-0 rounded px-2 py-1 font-mono text-[10px] transition sm:px-2.5 sm:text-[11px] ${
                cameraPreset === c.id
                  ? "bg-stark-cyan text-stark-bg font-semibold"
                  : "text-stark-text/80 hover:bg-stark-cyan/15"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="stark-panel pointer-events-auto flex items-center gap-1 rounded p-1.5">
            <span className="px-1.5 font-mono text-[10px] tracking-widest text-stark-cyan">TIME</span>
            {TIMES.map((t) => (
              <button
                key={t.id}
                onClick={() => setTimeOfDay(t.id)}
                className={`rounded px-2 py-1 font-mono text-[11px] transition ${
                  timeOfDay === t.id
                    ? "bg-stark-blue text-stark-bg font-semibold"
                    : "text-stark-text/80 hover:bg-stark-blue/20"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="stark-panel pointer-events-auto flex items-center gap-1 rounded p-1.5">
            <span className="px-1.5 font-mono text-[10px] tracking-widest text-stark-cyan">GFX</span>
            {PRESETS.map((p) => (
              <button
                key={p}
                onClick={() => setGraphicsPreset(p)}
                className={`rounded px-2 py-1 font-mono text-[11px] transition ${
                  graphicsPreset === p
                    ? "bg-stark-cyan text-stark-bg font-semibold"
                    : "text-stark-text/80 hover:bg-stark-cyan/15"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
