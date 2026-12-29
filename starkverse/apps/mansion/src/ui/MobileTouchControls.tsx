"use client";

import { useRef, useState } from "react";
import { mobileInputRef, useMansionStore } from "@/stores/useMansionStore";

const JOY_RADIUS = 34;

export function MobileTouchControls() {
  const entered = useMansionStore((s) => s.entered);
  const settingsOpen = useMansionStore((s) => s.settingsOpen);
  const isTouchDevice = useMansionStore((s) => s.isTouchDevice);

  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);

  const joyOrigin = useRef<{ x: number; y: number; id: number } | null>(null);
  const lookState = useRef<{ x: number; y: number; id: number } | null>(null);

  if (!isTouchDevice || !entered || settingsOpen) return null;

  const onJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      id: e.pointerId,
    };
    setJoyActive(true);
    updateJoy(e.clientX, e.clientY);
  };

  const updateJoy = (cx: number, cy: number) => {
    if (!joyOrigin.current) return;
    let dx = cx - joyOrigin.current.x;
    let dy = cy - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > JOY_RADIUS) {
      dx = (dx / dist) * JOY_RADIUS;
      dy = (dy / dist) * JOY_RADIUS;
    }
    setKnob({ x: dx, y: dy });
    // Gently auto-sprint when pushed to full edge (no extra RUN button clutter!)
    mobileInputRef.sprint = dist > JOY_RADIUS * 0.88;
    mobileInputRef.str = dx / JOY_RADIUS;
    mobileInputRef.fwd = -dy / JOY_RADIUS;
  };

  const onJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyOrigin.current || e.pointerId !== joyOrigin.current.id) return;
    e.stopPropagation();
    updateJoy(e.clientX, e.clientY);
  };

  const onJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!joyOrigin.current || e.pointerId !== joyOrigin.current.id) return;
    joyOrigin.current = null;
    setJoyActive(false);
    setKnob({ x: 0, y: 0 });
    mobileInputRef.fwd = 0;
    mobileInputRef.str = 0;
    mobileInputRef.sprint = false;
  };

  const onLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    lookState.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };

  const onLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!lookState.current || e.pointerId !== lookState.current.id) return;
    mobileInputRef.lookX += e.clientX - lookState.current.x;
    mobileInputRef.lookY += e.clientY - lookState.current.y;
    lookState.current.x = e.clientX;
    lookState.current.y = e.clientY;
  };

  const onLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!lookState.current || e.pointerId !== lookState.current.id) return;
    lookState.current = null;
  };

  const triggerInteract = () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyE" }));
    window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyE" }));
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20">
      {/* Right-side invisible touch-drag camera look zone */}
      <div
        className="pointer-events-auto absolute bottom-16 right-0 top-12 w-[62vw] touch-none"
        onPointerDown={onLookDown}
        onPointerMove={onLookMove}
        onPointerUp={onLookUp}
        onPointerCancel={onLookUp}
      />

      {/* Minimal, translucent left-thumb joystick (fades to 35% when idle!) */}
      <div
        className={`pointer-events-auto absolute bottom-5 left-5 flex h-20 w-20 touch-none items-center justify-center rounded-full border border-white/25 bg-black/25 transition-opacity duration-200 ${
          joyActive ? "opacity-90" : "opacity-35"
        }`}
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
      >
        <div
          className="h-9 w-9 rounded-full border border-white/55 bg-white/25"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Only 2 subtle right-thumb pills: USE & JUMP (zero clutter!) */}
      <div className="pointer-events-auto absolute bottom-5 right-5 flex items-center gap-2.5 opacity-55 transition-opacity active:opacity-95">
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            triggerInteract();
          }}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/35 font-mono text-[10px] font-semibold tracking-wider text-white/90 active:bg-stark-cyan active:text-stark-bg"
        >
          USE
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            mobileInputRef.jumpRequested = true;
          }}
          className="flex h-12 w-12 items-center justify-center rounded-full border border-white/40 bg-black/35 font-mono text-[10px] font-semibold tracking-wider text-white active:bg-stark-cyan active:text-stark-bg"
        >
          JMP
        </button>
      </div>
    </div>
  );
}
