"use client";

import {
  type CameraPreset,
  type GraphicsPreset,
  type TimeOfDay,
  useMansionStore,
} from "@/stores/useMansionStore";
import { playJarvisClip } from "@/interaction/jarvisAudio";
import { useInteractionStore } from "@/stores/useInteractionStore";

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

  if (!entered) {
    return (
      <div className="pointer-events-auto fixed inset-0 z-30 flex flex-col items-center justify-center bg-stark-bg/55 backdrop-blur-sm">
        <div className="stark-panel flex max-w-lg flex-col items-center rounded-md px-10 py-9 text-center">
          <div className="mb-2 font-mono text-[11px] tracking-[0.35em] text-stark-cyan">
            STARKVERSE // MALIBU POINT 10880
          </div>
          <h1 className="mb-3 text-3xl font-semibold tracking-[0.14em] text-stark-text">
            STAR MANSION
          </h1>
          <p className="mb-7 text-sm leading-relaxed text-stark-text/75">
            First-person exploration of the reconstructed Star Mansion — living rotunda,
            trophy suite, underground garage, Mark XLII suit hub, and Hall of Armor.
          </p>
          <button
            onClick={() => {
              playJarvisClip("welcomehome.wav");
              setEntered(true);
            }}
            className="rounded border border-stark-cyan/80 bg-stark-cyan/15 px-8 py-3 font-mono text-xs font-semibold tracking-[0.25em] text-stark-text transition hover:bg-stark-cyan hover:text-stark-bg"
          >
            ENTER MANSION (FPS)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="stark-panel pointer-events-auto rounded px-4 py-2">
          <div className="font-mono text-[10px] tracking-[0.28em] text-stark-cyan">
            STARKVERSE // {locationLabel}
          </div>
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

      {/* Bottom Controls */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="stark-panel pointer-events-auto flex flex-wrap items-center gap-1 rounded p-1.5">
          <span className="px-1.5 font-mono text-[10px] tracking-widest text-stark-cyan">
            GOTO
          </span>
          {LOCATIONS.map((c) => (
            <button
              key={c.id}
              onClick={() => selectCameraPreset(c.id)}
              className={`rounded px-2.5 py-1 font-mono text-[11px] transition ${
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
