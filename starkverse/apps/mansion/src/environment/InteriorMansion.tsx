"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { GRAPHICS_PRESETS } from "@/config/graphics";
import { useInteractionStore } from "@/stores/useInteractionStore";
import { playerPosRef, useMansionStore } from "@/stores/useMansionStore";
import { upgradeObjectMaterials } from "@/systems/pbrMaterialUpgrade";
import { disposeObjectGPU } from "@/systems/gpuDisposal";
import { VisionHologram } from "@/environment/VisionHologram";
import { HallOfArmorBayLights } from "@/environment/HallOfArmorBayLights";

interface RuntimeZone {
  id: string;
  url: string;
  entities: number;
  size_mb: number;
}

interface InteriorManifest {
  zones: RuntimeZone[];
}

// Only interior_shells (16.7 MB) loads immediately for instant playable startup!
const CORE_RESIDENT_ZONES = new Set(["interior_shells"]);

function ZoneLayer({
  id,
  url,
  anisotropy,
  visible,
}: {
  id: string;
  url: string;
  anisotropy: number;
  visible: boolean;
}) {
  const { scene } = useGLTF(url);
  const { gl } = useThree();
  const maxAniso = Math.min(anisotropy, gl.capabilities.getMaxAnisotropy());

  const prepared = useMemo(() => {
    const root = scene.clone(true);
    root.name = `zone_${id}`;
    upgradeObjectMaterials(
      root,
      maxAniso,
      false,
      id === "interior_shells" ? "interior" : "prop"
    );
    // Hide the obstructive grey hanging monitor slab directly over Vision's head
    // so the Mind Stone golden neural hologram floats cleanly unobstructed.
    if (id === "interior_workshop_garage") {
      root.traverse((obj) => {
        if (obj.name && obj.name.includes("under_props04")) {
          obj.visible = false;
        }
      });
    }
    return root;
  }, [id, scene, maxAniso]);

  useEffect(() => {
    return () => disposeObjectGPU(prepared);
  }, [prepared]);

  return <primitive object={prepared} visible={visible} />;
}

export function InteriorMansion() {
  const [manifest, setManifest] = useState<InteriorManifest | null>(null);
  // Progressive lazy streaming: furnishing zones only mount once player/camera enters range
  const [streamedZones, setStreamedZones] = useState<Record<string, boolean>>({
    interior_shells: true,
  });
  const [visibleZones, setVisibleZones] = useState<Record<string, boolean>>({
    interior_shells: true,
    exterior_details: true,
    interior_glass_doors: true,
    interior_hall_of_armor: true,
    interior_living_upper: true,
    interior_workshop_garage: true,
    interior_guesthouse_bath: true,
  });

  const graphicsPreset = useMansionStore((s) => s.graphicsPreset);
  const interiorLightMode = useInteractionStore((s) => s.interiorLightMode);
  const armorSpotlights = useInteractionStore((s) => s.armorSpotlights);
  const anisotropy = GRAPHICS_PRESETS[graphicsPreset].anisotropy;
  const cullTimer = useRef(0);

  useEffect(() => {
    let active = true;
    // Stagger glass & exterior detail props right after startup shell is playable
    const tGlass = setTimeout(() => {
      if (!active) return;
      setStreamedZones((prev) => ({
        ...prev,
        interior_glass_doors: true,
        exterior_details: true,
      }));
    }, 150);
    // Stream Draco-optimized living room furnishing pack quickly after shell
    const tLiving = setTimeout(() => {
      if (!active) return;
      setStreamedZones((prev) => ({
        ...prev,
        interior_living_upper: true,
      }));
    }, 450);

    fetch("/models/interior/interior_runtime_manifest.json")
      .then((r) => r.json())
      .then((data: InteriorManifest) => {
        if (active) setManifest(data);
      })
      .catch((err) => console.error("Failed to load interior_runtime_manifest.json:", err));
    return () => {
      active = false;
      clearTimeout(tGlass);
      clearTimeout(tLiving);
    };
  }, []);

  // 4 Hz spatial streaming & aggressive vertical floor occlusion culling
  useFrame((_, delta) => {
    cullTimer.current += delta;
    if (cullTimer.current < 0.25) return;
    cullTimer.current = 0;

    const px = playerPosRef.x;
    const py = playerPosRef.y;
    const pz = playerPosRef.z;

    const distMain = Math.hypot(px - 0, pz + 5);
    const distGuest = Math.hypot(px + 17, pz - 39);

    // 1. Trigger one-time lazy network load only when approaching lower / guest floors
    setStreamedZones((prev) => {
      let changed = false;
      const next = { ...prev };
      if (!next.interior_hall_of_armor && py < 31.0 && distMain < 65) {
        next.interior_hall_of_armor = true;
        changed = true;
      }
      if (!next.interior_workshop_garage && py < 31.0 && distMain < 55) {
        next.interior_workshop_garage = true;
        changed = true;
      }
      if (!next.interior_guesthouse_bath && distGuest < 42) {
        next.interior_guesthouse_bath = true;
        changed = true;
      }
      return changed ? next : prev;
    });

    // 2. Strict floor-level occlusion culling (saves 450-700 draw calls/frame!)
    const showLiving = distMain < 68 && py >= 29.0;
    const showWorkshop = distMain < 58 && py < 30.8;
    const showArmor = distMain < 65 && py < 31.5;
    const showGuest = distGuest < 45;

    setVisibleZones((prev) => {
      if (
        prev.interior_living_upper === showLiving &&
        prev.interior_workshop_garage === showWorkshop &&
        prev.interior_hall_of_armor === showArmor &&
        prev.interior_guesthouse_bath === showGuest
      ) {
        return prev;
      }
      return {
        ...prev,
        interior_living_upper: showLiving,
        interior_workshop_garage: showWorkshop,
        interior_hall_of_armor: showArmor,
        interior_guesthouse_bath: showGuest,
      };
    });
  });

  const orderedZones = useMemo(() => {
    if (!manifest) return [];
    const order = [
      "interior_shells",
      "exterior_details",
      "interior_glass_doors",
      "interior_hall_of_armor",
      "interior_living_upper",
      "interior_workshop_garage",
      "interior_guesthouse_bath",
    ];
    return [...manifest.zones].sort(
      (a, b) =>
        (order.indexOf(a.id) === -1 ? 99 : order.indexOf(a.id)) -
        (order.indexOf(b.id) === -1 ? 99 : order.indexOf(b.id))
    );
  }, [manifest]);

  const mult =
    interiorLightMode === "workshop_boost"
      ? 1.55
      : interiorLightMode === "night_stealth"
        ? 0.25
        : 1.0;

  return (
    <group name="StarMansionInteriorRoot">
      {/* Showcase-Grade Interior Lighting Rig (warm residential + crisp clearcoat workshop bays) */}
      <group name="InteriorLights">
        {visibleZones.interior_living_upper && (
          <>
            <pointLight position={[-2.9, 36.4, -6.1]} color="#fff1de" intensity={30 * mult} distance={36} decay={2} />
            <pointLight position={[18.5, 36.4, -9.0]} color="#ffebd2" intensity={24 * mult} distance={28} decay={2} />
            <pointLight position={[10.2, 40.8, -1.5]} color="#fff4e6" intensity={28 * mult} distance={28} decay={2} />
          </>
        )}
        {(visibleZones.interior_workshop_garage || visibleZones.interior_hall_of_armor) && (
          <>
            <pointLight position={[-4.8, 28.6, -7.2]} color="#eaf6ff" intensity={38 * mult} distance={30} decay={2} />
            {armorSpotlights && (
              <>
                <pointLight position={[-0.6, 28.1, -7.3]} color="#b8f2ff" intensity={30} distance={18} decay={2} />
                <pointLight position={[-10.2, 27.6, -2.5]} color="#f0f8ff" intensity={26} distance={16} decay={2} />
              </>
            )}
            <pointLight
              position={[-5.8, 25.2, -9.7]}
              color="#9be8ff"
              intensity={(armorSpotlights ? 34 : 14) * mult}
              distance={22}
              decay={2}
            />
          </>
        )}
        {visibleZones.interior_guesthouse_bath && (
          <pointLight position={[-18.0, 37.5, 39.5]} color="#ffedd6" intensity={26 * mult} distance={24} decay={2} />
        )}
      </group>

      {/* Cycle 1 & 2: Showcase Architectural Fixtures (Zero extra pointLight GPU cost!) */}
      {visibleZones.interior_living_upper && (
        <group name="Cycle1_LivingFixtures">
          {[
            [-6.5, 36.62, -4.5], [0.5, 36.62, -4.5], [-3.0, 36.62, -9.5],
            [3.5, 36.62, -8.5], [16.5, 36.62, -8.5], [22.0, 36.62, -10.5],
          ].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]} rotation={[Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.2, 16]} />
              <meshBasicMaterial color={interiorLightMode === "night_stealth" ? "#3b5670" : "#fff1d6"} />
            </mesh>
          ))}
        </group>
      )}

      {(visibleZones.interior_workshop_garage || visibleZones.interior_hall_of_armor) && (
        <group name="Cycle2_WorkshopAtmosphere">
          {/* Glowing Hall of Armor Floor Runway Strips */}
          {[-1.5, 0.2, -3.2].map((ox, i) => (
            <mesh key={i} position={[ox, 25.16, -7.2]} rotation={[-Math.PI / 2, 0, -0.45]}>
              <planeGeometry args={[0.07, 7.6]} />
              <meshBasicMaterial color="#00c8e8" transparent opacity={armorSpotlights ? 0.72 : 0.2} />
            </mesh>
          ))}
          {/* Overhead Linear Bay Light Strip */}
          <mesh position={[-0.4, 28.45, -7.3]} rotation={[Math.PI / 2, 0, -0.45]}>
            <planeGeometry args={[0.18, 6.2]} />
            <meshBasicMaterial color="#dcf8ff" />
          </mesh>
          {/* Sub-Basement Rotary Suit Hub Cyan Containment Ring */}
          <mesh position={[-5.88, 21.25, -9.67]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[3.4, 3.55, 48]} />
            <meshBasicMaterial color="#00c8e8" transparent opacity={0.68} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {/* Vision Mind Stone Projection Beam & Rotating Golden Neural Hologram (from user reference) */}
      <VisionHologram visible={visibleZones.interior_workshop_garage || visibleZones.interior_hall_of_armor} />

      {/* Cinematic Hall of Armor Vertical LED Light Pillars & Recessed Dark Titanium Vault Framing */}
      <HallOfArmorBayLights
        visible={visibleZones.interior_workshop_garage || visibleZones.interior_hall_of_armor}
        spotlightsOn={armorSpotlights}
      />

      {orderedZones
        .filter((z) => CORE_RESIDENT_ZONES.has(z.id) || streamedZones[z.id])
        .map((z) => (
          <Suspense key={z.id} fallback={null}>
            <ZoneLayer
              id={z.id}
              url={z.url}
              anisotropy={anisotropy}
              visible={visibleZones[z.id] ?? true}
            />
          </Suspense>
        ))}
    </group>
  );
}
