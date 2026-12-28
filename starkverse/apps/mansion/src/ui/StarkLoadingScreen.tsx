"use client";

import { useProgress } from "@react-three/drei";

export function StarkLoadingScreen() {
  const { active, progress, loaded, total, item } = useProgress();

  if (!active || progress >= 100) return null;

  const shortItem = item ? item.split("/").pop() : "Initializing WebGL2 Pipeline";

  return (
    <div className="pointer-events-none fixed bottom-20 right-4 z-40 w-72">
      <div className="stark-panel rounded-md px-4 py-3">
        <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.22em] text-stark-cyan">
          <span>STREAMING ASSETS</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stark-bg/80">
          <div
            className="h-full bg-gradient-to-r from-stark-cyan to-stark-blue transition-all duration-200"
            style={{ width: `${Math.min(100, Math.max(4, progress))}%` }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-stark-text/65">
          <span className="max-w-[180px] truncate">{shortItem}</span>
          <span>
            {loaded}/{total}
          </span>
        </div>
      </div>
    </div>
  );
}
