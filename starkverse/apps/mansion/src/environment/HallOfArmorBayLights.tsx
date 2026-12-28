"use client";

import { useMemo } from "react";
import * as THREE from "three";

/**
 * Cinematic MCU Hall of Armor Vault Framing & Vertical LED Light Pillars
 * Anchored directly to the exact GTA V suit positions in interior_hall_of_armor.glb:
 *   - stark_mk2: [ 0.61, 26.25, -9.70]
 *   - stark_mk3: [-0.12, 26.26, -8.11]
 *   - stark_mk4: [-0.77, 26.25, -6.47]
 *   - stark_mk5: [-1.47, 26.26, -4.89]
 * Row center: [-0.44, 26.25, -7.29]
 * Row heading angle along the 4 bays (dir from MK2 -> MK5: [-2.08, 0, +4.81]):
 *   yaw = atan2(-0.397, -0.918) aligned so local +Z runs along the row of suits,
 *   local +X points OUT toward the player in the workshop!
 */

const BAY_CENTER: [number, number, number] = [-0.44, 25.18, -7.29];
// Tangent along row (MK2 -> MK5): normalize(-2.08, 0, 4.81) = (-0.397, 0, 0.918)
// Normal facing outward toward workshop player: (-0.918, 0, -0.397)
// Rotate local X -> (-0.918, 0, -0.397), local Z -> (-0.397, 0, 0.918) => ry = +2.731 rad
// Check: Ry(a)*(0,0,1) = (sin a, 0, cos a). For (-0.397, 0, 0.918), a = -0.408 rad (-23.4 deg).
// Check: Ry(-0.408)*(1,0,0) = (cos(-0.408), 0, -sin(-0.408)) = (0.918, 0, +0.397) -> BACK into wall!
// So local -X faces OUT toward workshop, local +X points INTO wall behind suits!
const ROW_YAW = -0.408;

const BAY_OFFSETS_Z = [-2.61, -0.87, 0.87, 2.61]; // 4 bays, 1.74m spacing
const PILLAR_OFFSETS_Z = [-3.48, -1.74, 0.0, 1.74, 3.48]; // 5 vertical LED light pillars framing all 4 bays

export function HallOfArmorBayLights({
  visible,
  spotlightsOn,
}: {
  visible: boolean;
  spotlightsOn: boolean;
}) {
  const glowColor = spotlightsOn ? "#e8f6ff" : "#3a5268";
  const haloColor = spotlightsOn ? "#8fdcff" : "#1a2a38";
  const glowOpacity = spotlightsOn ? 0.98 : 0.3;
  const haloOpacity = spotlightsOn ? 0.24 : 0.05;

  const darkFrameMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#151a22",
        metalness: 0.78,
        roughness: 0.34,
        envMapIntensity: 0.85,
      }),
    []
  );

  const alcoveBackMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#1b212a",
        metalness: 0.55,
        roughness: 0.52,
        envMapIntensity: 0.55,
      }),
    []
  );

  if (!visible) return null;

  return (
    <group name="HallOfArmorVaultUpgrade" position={BAY_CENTER} rotation={[0, ROW_YAW, 0]}>
      {/* Dark gunmetal recessed header beam across all 4 bays */}
      <mesh position={[-0.08, 2.98, 0]} material={darkFrameMat}>
        <boxGeometry args={[1.05, 0.2, 7.25]} />
      </mesh>
      {/* Sleek recessed dark bottom sill plinth */}
      <mesh position={[-0.06, 0.04, 0]} material={darkFrameMat}>
        <boxGeometry args={[1.02, 0.08, 7.25]} />
      </mesh>
      {/* Continuous horizontal glowing bottom edge strip (subtle cool-white sheen) */}
      <mesh position={[-0.56, 0.085, 0]}>
        <boxGeometry args={[0.02, 0.018, 6.96]} />
        <meshBasicMaterial color={spotlightsOn ? "#cceeff" : "#223444"} transparent opacity={spotlightsOn ? 0.75 : 0.2} />
      </mesh>

      {/* Subtle dark brushed backdrop panel behind the 4 suits so chrome/crimson/gold pops! */}
      <mesh position={[0.48, 1.5, 0]} material={alcoveBackMat}>
        <boxGeometry args={[0.06, 2.86, 7.12]} />
      </mesh>

      {/* 5 Vertical Cool-White/Ice-Blue Glowing LED Light Pillars framing each bay */}
      {PILLAR_OFFSETS_Z.map((pz, i) => (
        <group key={i} position={[0, 0, pz]}>
          {/* Dark anodized titanium vertical divider frame */}
          <mesh position={[-0.1, 1.5, 0]} material={darkFrameMat}>
            <boxGeometry args={[0.92, 2.86, 0.14]} />
          </mesh>
          {/* Crisp recessed vertical white-blue LED core strip on outer front face */}
          <mesh position={[-0.57, 1.49, 0]}>
            <boxGeometry args={[0.026, 2.74, 0.078]} />
            <meshBasicMaterial color={glowColor} transparent opacity={glowOpacity} />
          </mesh>
          {/* Soft wide vertical glow diffuser halo flanking both sides of the divider */}
          <mesh position={[-0.585, 1.49, 0]}>
            <boxGeometry args={[0.015, 2.78, 0.19]} />
            <meshBasicMaterial
              color={haloColor}
              transparent
              opacity={haloOpacity}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          {/* Inner side edge strips casting crisp rim light across each suit's shoulders & legs */}
          {i < PILLAR_OFFSETS_Z.length - 1 && (
            <mesh position={[-0.44, 1.49, 0.074]}>
              <boxGeometry args={[0.04, 2.66, 0.016]} />
              <meshBasicMaterial color={glowColor} transparent opacity={spotlightsOn ? 0.9 : 0.2} />
            </mesh>
          )}
          {i > 0 && (
            <mesh position={[-0.44, 1.49, -0.074]}>
              <boxGeometry args={[0.04, 2.66, 0.016]} />
              <meshBasicMaterial color={glowColor} transparent opacity={spotlightsOn ? 0.9 : 0.2} />
            </mesh>
          )}
        </group>
      ))}

      {/* 4 Recessed Bay Ceiling Downlight Lenses (zero extra pointLight cost!) */}
      {BAY_OFFSETS_Z.map((bz, i) => (
        <group key={`bay-${i}`} position={[-0.12, 2.865, bz]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.26, 0.86]} />
            <meshBasicMaterial color={spotlightsOn ? "#f0f9ff" : "#223444"} />
          </mesh>
          {/* Pedestal floor ring centered under each armor */}
          <mesh position={[0.08, -2.78, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.38, 0.415, 36]} />
            <meshBasicMaterial
              color={spotlightsOn ? "#7fe2ff" : "#1c3344"}
              transparent
              opacity={spotlightsOn ? 0.58 : 0.15}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}

      {/* Balanced pair of crisp cool-white showcase lights raking across all 4 clearcoat suits */}
      {spotlightsOn && (
        <>
          <pointLight position={[-1.35, 1.95, -1.74]} color="#e6f5ff" intensity={16} distance={9.5} decay={2} />
          <pointLight position={[-1.35, 1.95, 1.74]} color="#e6f5ff" intensity={16} distance={9.5} decay={2} />
        </>
      )}
    </group>
  );
}
