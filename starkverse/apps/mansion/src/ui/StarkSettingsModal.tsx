"use client";

import {
  type GraphicsPreset,
  type TimeOfDay,
  useMansionStore,
} from "@/stores/useMansionStore";
import { useInteractionStore } from "@/stores/useInteractionStore";

const PRESETS: GraphicsPreset[] = ["LOW", "MEDIUM", "HIGH", "ULTRA"];
const TIMES: { id: TimeOfDay; label: string }[] = [
  { id: "day", label: "Malibu Daylight" },
  { id: "sunset", label: "Golden Hour Sunset" },
  { id: "night", label: "Pacific Night" },
];

export function StarkSettingsModal() {
  const {
    entered,
    settingsOpen,
    setSettingsOpen,
    graphicsPreset,
    setGraphicsPreset,
    gfxOverrides,
    updateGfxOverride,
    timeOfDay,
    setTimeOfDay,
    fps,
    drawCalls,
    triangles,
    geometries,
    textures,
  } = useMansionStore();

  const { audioMuted, toggleAudioMuted } = useInteractionStore();

  if (!entered || !settingsOpen) return null;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-stark-bg/70 backdrop-blur-md p-4">
      <div className="stark-panel w-full max-w-xl rounded-md p-6">
        <div className="flex items-start justify-between border-b border-stark-cyan/30 pb-3">
          <div>
            <div className="font-mono text-[10px] tracking-[0.3em] text-stark-cyan">
              STARKVERSE ENGINE // SYSTEM CONFIGURATION
            </div>
            <h2 className="mt-1 text-lg font-semibold tracking-widest text-stark-text">
              PAUSE & GRAPHICS SETTINGS
            </h2>
          </div>
          <button
            onClick={() => setSettingsOpen(false)}
            className="rounded border border-stark-cyan/45 px-3 py-1 font-mono text-xs text-stark-cyan hover:bg-stark-cyan hover:text-stark-bg"
          >
            RESUME [TAB]
          </button>
        </div>

        {/* Master Graphics Preset */}
        <div className="mt-4">
          <div className="mb-1.5 font-mono text-[10px] tracking-widest text-stark-cyan">
            MASTER QUALITY PRESET
          </div>
          <div className="grid grid-cols-4 gap-2">
            {PRESETS.map((p) => (
              <button
                key={p}
                onClick={() => setGraphicsPreset(p)}
                className={`rounded border py-2 font-mono text-xs font-semibold transition ${
                  graphicsPreset === p
                    ? "border-stark-cyan bg-stark-cyan text-stark-bg"
                    : "border-stark-cyan/25 bg-stark-bg/50 text-stark-text/80 hover:border-stark-cyan"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Fine-Grained Rendering Pipeline Toggles */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            onClick={() => updateGfxOverride("shadowsEnabled", !gfxOverrides.shadowsEnabled)}
            className="flex items-center justify-between rounded border border-stark-cyan/25 bg-stark-bg/55 px-3.5 py-2.5 text-left hover:border-stark-cyan"
          >
            <span className="text-xs text-stark-text">Sun & Interior Shadows</span>
            <span
              className={`font-mono text-xs font-bold ${
                gfxOverrides.shadowsEnabled ? "text-stark-success" : "text-stark-text/40"
              }`}
            >
              {gfxOverrides.shadowsEnabled ? "ON" : "OFF"}
            </span>
          </button>

          <button
            onClick={() => updateGfxOverride("aoEnabled", !gfxOverrides.aoEnabled)}
            className="flex items-center justify-between rounded border border-stark-cyan/25 bg-stark-bg/55 px-3.5 py-2.5 text-left hover:border-stark-cyan"
          >
            <span className="text-xs text-stark-text">Ambient Occlusion (SSAO+SMAA)</span>
            <span
              className={`font-mono text-xs font-bold ${
                gfxOverrides.aoEnabled ? "text-stark-success" : "text-stark-text/40"
              }`}
            >
              {gfxOverrides.aoEnabled ? "ON" : "OFF"}
            </span>
          </button>

          <button
            onClick={() => updateGfxOverride("bloomEnabled", !gfxOverrides.bloomEnabled)}
            className="flex items-center justify-between rounded border border-stark-cyan/25 bg-stark-bg/55 px-3.5 py-2.5 text-left hover:border-stark-cyan"
          >
            <span className="text-xs text-stark-text">Cinematic Bloom & Grading</span>
            <span
              className={`font-mono text-xs font-bold ${
                gfxOverrides.bloomEnabled ? "text-stark-success" : "text-stark-text/40"
              }`}
            >
              {gfxOverrides.bloomEnabled ? "ON" : "OFF"}
            </span>
          </button>

          <button
            onClick={() => updateGfxOverride("contactShadows", !gfxOverrides.contactShadows)}
            className="flex items-center justify-between rounded border border-stark-cyan/25 bg-stark-bg/55 px-3.5 py-2.5 text-left hover:border-stark-cyan"
          >
            <span className="text-xs text-stark-text">Interior Contact Shadows</span>
            <span
              className={`font-mono text-xs font-bold ${
                gfxOverrides.contactShadows ? "text-stark-success" : "text-stark-text/40"
              }`}
            >
              {gfxOverrides.contactShadows ? "ON" : "OFF"}
            </span>
          </button>
        </div>

        {/* Exposure & Atmosphere */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded border border-stark-cyan/20 bg-stark-bg/50 px-3.5 py-2.5">
            <div className="flex justify-between font-mono text-[10px] tracking-widest text-stark-cyan">
              <span>ACES EXPOSURE</span>
              <span>{gfxOverrides.exposureMult.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.65}
              max={1.45}
              step={0.05}
              value={gfxOverrides.exposureMult}
              onChange={(e) => updateGfxOverride("exposureMult", parseFloat(e.target.value))}
              className="mt-2 w-full accent-stark-cyan"
            />
          </div>

          <button
            onClick={toggleAudioMuted}
            className="flex items-center justify-between rounded border border-stark-cyan/20 bg-stark-bg/50 px-3.5 py-2.5 text-left hover:border-stark-cyan"
          >
            <div>
              <div className="font-mono text-[10px] tracking-widest text-stark-cyan">
                J.A.R.V.I.S. VOICE AUDIO
              </div>
              <div className="mt-0.5 text-xs text-stark-text">SoundEmitter Dialogue</div>
            </div>
            <span
              className={`font-mono text-xs font-bold ${
                !audioMuted ? "text-stark-success" : "text-stark-alert"
              }`}
            >
              {audioMuted ? "MUTED" : "ENABLED"}
            </span>
          </button>
        </div>

        {/* Time of Day */}
        <div className="mt-4">
          <div className="mb-1.5 font-mono text-[10px] tracking-widest text-stark-cyan">
            ATMOSPHERE & SOLAR LIGHTING
          </div>
          <div className="grid grid-cols-3 gap-2">
            {TIMES.map((t) => (
              <button
                key={t.id}
                onClick={() => setTimeOfDay(t.id)}
                className={`rounded border py-1.5 font-mono text-xs transition ${
                  timeOfDay === t.id
                    ? "border-stark-blue bg-stark-blue text-stark-bg font-semibold"
                    : "border-stark-cyan/20 bg-stark-bg/50 text-stark-text/80 hover:border-stark-blue"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live WebGL2 Memory & Controls Reference */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stark-cyan/20 pt-3 font-mono text-[11px] text-stark-text/70">
          <div>
            FPS <span className="text-stark-success">{fps}</span> • CALLS{" "}
            <span className="text-stark-text">{drawCalls}</span> • TRIS{" "}
            <span className="text-stark-text">{Math.round(triangles / 1000)}k</span> • GEOM{" "}
            <span className="text-stark-text">{geometries}</span> • TEX{" "}
            <span className="text-stark-text">{textures}</span>
          </div>
          <div className="text-[10px] text-stark-cyan/80">
            WASD Move • Shift Run • Space Jump • E Interact • ESC Unlock Mouse
          </div>
        </div>
      </div>
    </div>
  );
}
