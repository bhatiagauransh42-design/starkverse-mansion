"use client";

import { useInteractionStore } from "@/stores/useInteractionStore";
import { type CameraPreset, useMansionStore } from "@/stores/useMansionStore";

function getRegisteredDoorIds(): string[] {
  if (typeof window === "undefined") return [];
  const fn = (window as unknown as { __getStarkDoorIds?: () => string[] }).__getStarkDoorIds;
  return fn ? fn() : [];
}

const TRANSIT_FLOORS: { id: CameraPreset; label: string; elev: string }[] = [
  { id: "trophy", label: "Upper Trophy & Master Suite", elev: "+37.5m" },
  { id: "living", label: "Main Living Rotunda", elev: "+32.9m" },
  { id: "terrace", label: "Infinity Pool Terrace", elev: "+32.9m" },
  { id: "hall_of_armor", label: "Underground Garage & Hall of Armor", elev: "+25.1m" },
  { id: "suit_hub", label: "Sub-Basement Mark XLII Suit Hub", elev: "+21.2m" },
  { id: "jarvis_lounge", label: "Guest House J.A.R.V.I.S. Lounge", elev: "+35.3m" },
];

export function InteractionOverlay() {
  const {
    focused,
    inspectedItem,
    closeInspection,
    jarvisOpen,
    setJarvisOpen,
    setAllDoors,
    interiorLightMode,
    cycleInteriorLightMode,
    armorSpotlights,
    toggleArmorSpotlights,
    hubRotating,
    toggleHubRotating,
    statusBanner,
  } = useInteractionStore();

  const entered = useMansionStore((s) => s.entered);
  const selectCameraPreset = useMansionStore((s) => s.selectCameraPreset);

  if (!entered) return null;

  return (
    <>
      {/* Transient JARVIS Telemetry Banner */}
      {statusBanner && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-30 -translate-x-1/2">
          <div className="stark-panel rounded px-5 py-2 font-mono text-xs tracking-[0.2em] text-stark-cyan">
            {statusBanner}
          </div>
        </div>
      )}

      {/* Contextual Interaction Prompt (only visible when near & facing an interactive object) */}
      {focused && !inspectedItem && !jarvisOpen && (
        <div className="pointer-events-auto fixed bottom-24 left-1/2 z-20 -translate-x-1/2">
          <button
            onClick={() => focused.onTrigger?.()}
            className="stark-panel flex items-center gap-3 rounded-md px-4 py-2.5 text-left transition hover:border-stark-cyan"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded border border-stark-cyan bg-stark-cyan/20 font-mono text-xs font-bold text-stark-cyan">
              E
            </span>
            <div>
              <div className="text-xs font-medium tracking-wide text-stark-text">
                Press <span className="text-stark-cyan">E</span> to {focused.prompt}
              </div>
              <div className="font-mono text-[10px] tracking-widest text-stark-text/55">
                RANGE {focused.distance}M • {focused.category.replace("_", " ").toUpperCase()}
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Asset / Armor Technical Inspection Dossier */}
      {inspectedItem && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-stark-bg/60 backdrop-blur-sm p-4">
          <div className="stark-panel w-full max-w-md rounded-md p-6">
            <div className="flex items-start justify-between border-b border-stark-cyan/25 pb-3">
              <div>
                <div className="font-mono text-[10px] tracking-[0.28em] text-stark-cyan">
                  {inspectedItem.subtitle.toUpperCase()}
                </div>
                <h2 className="mt-1 text-lg font-semibold tracking-wider text-stark-text">
                  {inspectedItem.title}
                </h2>
              </div>
              <button
                onClick={closeInspection}
                className="rounded border border-stark-cyan/40 px-2.5 py-1 font-mono text-[11px] text-stark-cyan hover:bg-stark-cyan hover:text-stark-bg"
              >
                ESC
              </button>
            </div>

            {inspectedItem.description && (
              <p className="mt-4 text-xs leading-relaxed text-stark-text/80">
                {inspectedItem.description}
              </p>
            )}

            {inspectedItem.specs && (
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                {inspectedItem.specs.map((sp) => (
                  <div
                    key={sp.label}
                    className="rounded border border-stark-cyan/20 bg-stark-bg/60 px-3 py-2"
                  >
                    <div className="font-mono text-[9px] tracking-widest text-stark-cyan/80">
                      {sp.label}
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-stark-text">{sp.value}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                onClick={closeInspection}
                className="rounded bg-stark-cyan px-4 py-1.5 font-mono text-xs font-semibold tracking-wider text-stark-bg hover:bg-stark-blue"
              >
                RESUME EXPLORATION
              </button>
            </div>
          </div>
        </div>
      )}

      {/* J.A.R.V.I.S. Interactive Command Console */}
      {jarvisOpen && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-stark-bg/65 backdrop-blur-sm p-4">
          <div className="stark-panel w-full max-w-lg rounded-md p-6">
            <div className="flex items-start justify-between border-b border-stark-cyan/30 pb-3">
              <div>
                <div className="font-mono text-[10px] tracking-[0.3em] text-stark-cyan">
                  MALIBU POINT 10880 // CENTRAL MAINFRAME
                </div>
                <h2 className="mt-1 text-lg font-semibold tracking-widest text-stark-text">
                  J.A.R.V.I.S. ENVIRONMENTAL & SECURITY CONTROL
                </h2>
              </div>
              <button
                onClick={() => setJarvisOpen(false)}
                className="rounded border border-stark-cyan/40 px-2.5 py-1 font-mono text-[11px] text-stark-cyan hover:bg-stark-cyan hover:text-stark-bg"
              >
                ESC
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                onClick={() => setAllDoors(true, getRegisteredDoorIds())}
                className="rounded border border-stark-cyan/35 bg-stark-cyan/10 px-3.5 py-2.5 text-left transition hover:bg-stark-cyan/25"
              >
                <div className="font-mono text-[10px] tracking-widest text-stark-cyan">
                  PERIMETER & ROOMS
                </div>
                <div className="mt-0.5 text-xs font-semibold text-stark-text">
                  Unlock & Open All Doors
                </div>
              </button>

              <button
                onClick={() => setAllDoors(false, getRegisteredDoorIds())}
                className="rounded border border-stark-alert/45 bg-stark-alert/10 px-3.5 py-2.5 text-left transition hover:bg-stark-alert/25"
              >
                <div className="font-mono text-[10px] tracking-widest text-stark-alert">
                  HOUSE PARTY LOCKDOWN
                </div>
                <div className="mt-0.5 text-xs font-semibold text-stark-text">
                  Seal All Mansion Doors
                </div>
              </button>

              <button
                onClick={cycleInteriorLightMode}
                className="rounded border border-stark-cyan/35 bg-stark-bg/60 px-3.5 py-2.5 text-left transition hover:border-stark-cyan"
              >
                <div className="font-mono text-[10px] tracking-widest text-stark-cyan">
                  INTERIOR LIGHTING
                </div>
                <div className="mt-0.5 text-xs font-semibold text-stark-text">
                  Mode: {interiorLightMode.replace("_", " ").toUpperCase()}
                </div>
              </button>

              <button
                onClick={toggleArmorSpotlights}
                className="rounded border border-stark-cyan/35 bg-stark-bg/60 px-3.5 py-2.5 text-left transition hover:border-stark-cyan"
              >
                <div className="font-mono text-[10px] tracking-widest text-stark-cyan">
                  HALL OF ARMOR BAYS
                </div>
                <div className="mt-0.5 text-xs font-semibold text-stark-text">
                  Spotlights: {armorSpotlights ? "ONLINE" : "STANDBY"}
                </div>
              </button>

              <button
                onClick={toggleHubRotating}
                className="rounded border border-stark-cyan/35 bg-stark-bg/60 px-3.5 py-2.5 text-left transition hover:border-stark-cyan sm:col-span-2"
              >
                <div className="font-mono text-[10px] tracking-widest text-stark-cyan">
                  SUB-BASEMENT MARK XLII GANTRY
                </div>
                <div className="mt-0.5 text-xs font-semibold text-stark-text">
                  Rotary Suit Hub Motor: {hubRotating ? "ENGAGED" : "HALTED"}
                </div>
              </button>
            </div>

            <div className="mt-4 border-t border-stark-cyan/20 pt-3">
              <div className="mb-2 font-mono text-[10px] tracking-widest text-stark-cyan">
                DIRECT FLOOR TRANSIT
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {TRANSIT_FLOORS.map((fl) => (
                  <button
                    key={fl.id}
                    onClick={() => {
                      selectCameraPreset(fl.id);
                      setJarvisOpen(false);
                    }}
                    className="flex items-center justify-between rounded border border-stark-cyan/20 bg-stark-bg/50 px-2.5 py-1.5 text-left font-mono text-[11px] text-stark-text/85 hover:border-stark-cyan hover:text-stark-cyan"
                  >
                    <span className="truncate">{fl.label}</span>
                    <span className="ml-2 text-[10px] text-stark-cyan/75">{fl.elev}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
