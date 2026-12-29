"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, PerformanceMonitor, useGLTF } from "@react-three/drei";

// Point Drei's Draco decoder to our local WASM decoder (zero CDN latency, works offline)
useGLTF.setDecoderPath("/draco/gltf/");
import { Physics } from "@react-three/rapier";
import {
  EffectComposer,
  Bloom,
  BrightnessContrast,
  SMAA,
  SSAO,
  Vignette,
} from "@react-three/postprocessing";
import * as THREE from "three";
import { GRAPHICS_PRESETS } from "@/config/graphics";
import { useMansionStore } from "@/stores/useMansionStore";
import { MalibuEnvironment } from "@/environment/MalibuEnvironment";
import { MalibuCoastline } from "@/environment/MalibuCoastline";
import { MalibuOcean } from "@/shaders/MalibuOcean";
import { ExteriorMansion } from "@/environment/ExteriorMansion";
import { ExteriorSupercars } from "@/environment/ExteriorSupercars";
import { InteriorMansion } from "@/environment/InteriorMansion";
import { MansionCollider } from "@/environment/MansionCollider";
import { PlayerController } from "@/player/PlayerController";
import { InteractionSystem } from "@/interaction/InteractionSystem";

function PerfMonitor() {
  const { gl } = useThree();
  const setPerfStats = useMansionStore((s) => s.setPerfStats);
  const acc = useRef({ frames: 0, elapsed: 0 });

  useFrame((_, delta) => {
    acc.current.frames += 1;
    acc.current.elapsed += delta;
    if (acc.current.elapsed >= 0.75) {
      const fps = Math.round(acc.current.frames / acc.current.elapsed);
      setPerfStats(
        fps,
        gl.info.render.calls,
        gl.info.render.triangles,
        gl.info.memory.geometries,
        gl.info.memory.textures
      );
      acc.current.frames = 0;
      acc.current.elapsed = 0;
    }
  });

  return null;
}

export function MansionExperience() {
  const graphicsPreset = useMansionStore((s) => s.graphicsPreset);
  const setGraphicsPreset = useMansionStore((s) => s.setGraphicsPreset);
  const setIsTouchDevice = useMansionStore((s) => s.setIsTouchDevice);
  const setColliderReadyStore = useMansionStore((s) => s.setColliderReady);
  const gfxOverrides = useMansionStore((s) => s.gfxOverrides);
  const toggleSettings = useMansionStore((s) => s.toggleSettings);
  const gfx = GRAPHICS_PRESETS[graphicsPreset];
  const [adaptiveDpr, setAdaptiveDpr] = useState<number>(gfx.dpr[1]);
  const [colliderReady, setColliderReady] = useState(false);

  // Auto-detect Android / touch devices — use crisp MEDIUM preset (native DPR, 8x anisotropy,
  // frozen static shadows & 256 reflections — zero blur, still silky-smooth with no EffectComposer!)
  useEffect(() => {
    const touch =
      typeof window !== "undefined" &&
      (window.matchMedia("(pointer: coarse)").matches ||
        /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent));
    setIsTouchDevice(touch);
    if (touch) {
      setGraphicsPreset("MEDIUM");
    }
  }, [setIsTouchDevice, setGraphicsPreset]);

  useEffect(() => {
    setAdaptiveDpr(gfx.dpr[1]);
  }, [graphicsPreset, gfx.dpr]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Tab" || e.code === "KeyP") {
        e.preventDefault();
        if (document.pointerLockElement) document.exitPointerLock?.();
        toggleSettings();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleSettings]);

  const useComposer = gfxOverrides.aoEnabled || gfxOverrides.bloomEnabled;

  return (
    <div className="fixed inset-0 h-screen w-screen bg-stark-bg">
      <Canvas
        shadows={gfxOverrides.shadowsEnabled}
        dpr={adaptiveDpr}
        camera={{ fov: 65, near: 0.35, far: 1200, position: [-3.0, 34.77, -6.0] }}
        gl={{
          antialias: !useComposer,
          powerPreference: "high-performance",
          stencil: false,
          depth: true,
          preserveDrawingBuffer: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.02,
        }}
      >
        <PerformanceMonitor
          bounds={() => [48, 60]}
          onDecline={() =>
            setAdaptiveDpr((cur) => Math.max(gfx.dpr[0], Number((cur - 0.1).toFixed(2))))
          }
          onIncline={() =>
            setAdaptiveDpr((cur) => Math.min(gfx.dpr[1], Number((cur + 0.08).toFixed(2))))
          }
        />
        <MalibuEnvironment />
        <MalibuCoastline />
        <MalibuOcean />

        <Suspense fallback={null}>
          <ExteriorMansion />
          <ExteriorSupercars />
        </Suspense>
        <InteriorMansion />
        <InteractionSystem />

        {gfxOverrides.contactShadows && (
          <ContactShadows
            position={[-2.5, 32.91, -6.0]}
            opacity={0.38}
            scale={30}
            blur={2.0}
            far={3.5}
            resolution={256}
            frames={1}
          />
        )}

        <Suspense fallback={null}>
          <Physics gravity={[0, -20, 0]} timeStep={1 / 60}>
            <MansionCollider
              onReady={() => {
                setColliderReady(true);
                setColliderReadyStore(true);
              }}
            />
            <PlayerController active={colliderReady} />
          </Physics>
        </Suspense>

        <PerfMonitor />

        {useComposer && (
          <EffectComposer
            enableNormalPass={gfxOverrides.aoEnabled}
            multisampling={0}
          >
            {gfxOverrides.aoEnabled ? (
              <SSAO
                samples={graphicsPreset === "ULTRA" ? 16 : 8}
                radius={0.22}
                intensity={10}
                luminanceInfluence={0.55}
                worldDistanceThreshold={45}
                worldDistanceFalloff={12}
                worldProximityThreshold={0.8}
                worldProximityFalloff={0.25}
              />
            ) : (
              <BrightnessContrast brightness={0} contrast={0} />
            )}
            {gfxOverrides.bloomEnabled ? (
              <Bloom
                intensity={gfx.bloomIntensity || 0.18}
                luminanceThreshold={0.93}
                luminanceSmoothing={0.25}
                mipmapBlur
              />
            ) : (
              <BrightnessContrast brightness={0} contrast={0} />
            )}
            <Vignette eskil={false} offset={0.26} darkness={0.3} />
            {gfxOverrides.aoEnabled ? <SMAA /> : <BrightnessContrast brightness={0} contrast={0} />}
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
