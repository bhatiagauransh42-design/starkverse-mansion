"use client";

import { useRef, useState } from "react";
import { mobileInputRef, useMansionStore } from "@/stores/useMansionStore";

const JOY_RADIUS = 44;

export function MobileTouchControls() {
  const entered = useMansionStore((s) => s.entered);
  const settingsOpen = useMansionStore((s) => s.settingsOpen);
  const isTouchDevice = useMansionStore((s) => s.isTouchDevice);
  const toggleFlashlight = useMansionStore((s) => s.toggleFlashlight);
  const flashlightOn = useMansionStore((s) => s.flashlightOn);

  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);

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
    setKnob({ x: 0, y: 0 });
    mobileInputRef.fwd = 0;
    mobileInputRef.str = 0;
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

  const toggleRun = () => {
    const next = !sprinting;
    setSprinting(next);
    mobileInputRef.sprint = next;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-25">
      {/* Right-side invisible touch-drag camera look pad */}
      <div
        className="pointer-events-auto absolute bottom-20 right-0 top-14 w-[56vw] touch-none"
        onPointerDown={onLookDown}
        onPointerMove={onLookMove}
        onPointerUp={onLookUp}
        onPointerCancel={onLookUp}
      />

      {/* Left-thumb virtual analog joystick */}
      <div
        className="pointer-events-auto absolute bottom-20 left-6 flex h-28 w-28 touch-none items-center justify-center rounded-full border border-stark-cyan/45 bg-stark-bg/35 backdrop-blur-sm"
        onPointerDown={onJoyDown}
        onPointerMove={onJoyMove}
        onPointerUp={onJoyUp}
        onPointerCancel={onJoyUp}
      >
        <div
          className="h-11 w-11 rounded-full border border-stark-cyan/90 bg-stark-cyan/35 shadow-[0_0_14px_rgba(0,200,232,0.45)]"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Right-thumb compact action buttons */}
      <div className="pointer-events-auto absolute bottom-20 right-5 flex flex-col items-end gap-2.5">
        <div className="flex gap-2.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              toggleFlashlight();
            }}
            className={`h-11 w-14 rounded-full border font-mono text-[10px] font-semibold tracking-wider backdrop-blur-sm ${
              flashlightOn
                ? "border-stark-cyan bg-stark-cyan text-stark-bg"
                : "border-stark-cyan/45 bg-stark-bg/45 text-stark-text"
            }`}
          >
            LAMP
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              triggerInteract();
            }}
            className="h-11 w-14 rounded-full border border-stark-cyan/60 bg-stark-bg/45 font-mono text-[10px] font-semibold tracking-wider text-stark-cyan backdrop-blur-sm active:bg-stark-cyan active:text-stark-bg"
          >
            USE
          </button>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              toggleRun();
            }}
            className={`h-11 w-14 rounded-full border font-mono text-[10px] font-semibold tracking-wider backdrop-blur-sm ${
              sprinting
                ? "border-stark-amber bg-stark-amber text-stark-bg"
                : "border-stark-cyan/45 bg-stark-bg/45 text-stark-text"
            }`}
          >
            RUN
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              mobileInputRef.jumpRequested = true;
            }}
            className="h-14 w-16 rounded-full border border-stark-cyan/80 bg-stark-cyan/20 font-mono text-[11px] font-semibold tracking-wider text-stark-text backdrop-blur-sm active:bg-stark-cyan active:text-stark-bg"
          >
            JUMP
          </button>
        </div>
      </div>
    </div>
  );
}
