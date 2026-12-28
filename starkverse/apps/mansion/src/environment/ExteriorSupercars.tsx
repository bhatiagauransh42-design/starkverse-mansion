"use client";

import { Suspense, useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { disposeObjectGPU } from "@/systems/gpuDisposal";
import {
  getBrakeRotorTexture,
  getCarbonFiberPBR,
  getMetallicFlakeNormal,
  getTireTreadPBR,
} from "@/systems/automotivePBR";

interface SupercarSpec {
  id: string;
  label: string;
  url: string;
  pos: [number, number, number];
  yaw: number;
  paint: string;
  sheenColor: string;
  caliper: string;
  rimColor: string;
  metalness: number;
  roughness: number;
  iridescence: number;
  wheelBaseHalf: number;
  trackHalf: number;
  bodyLift: number;
  wheelRadius: number;
  exhaustSpread: number;
  hasOemMaterials: boolean;
}

/**
 * 6 Gen9 Enhanced GTA V Supercars on the concrete Statue Plaza:
 * - adder (Bugatti Veyron), zentorno (Lamborghini Sesto Elemento), t20 (McLaren),
 *   and osiris (Pagani Huayra) carry REAL decoded Gen9 .ytd OEM manufacturer textures
 *   (leather, Alcantara, stitching, dials, badges, grilles, lights, carbon & glass)!
 * - All 6 feature Forza-grade two-stage metallic flake clearcoat, 2x2 twill carbon fiber,
 *   high-IOR transparent cabin glass revealing the interior, quad titanium exhausts,
 *   and multi-part staggered 3D forged wheels with cross-drilled carbon-ceramic rotors.
 */
const SUPERCAR_LINEUP: SupercarSpec[] = [
  {
    id: "entity2",
    label: "Koenigsegg",
    url: "/models/cars/entity2.glb",
    pos: [12.5, 33.158, 17.5],
    yaw: 0.92,
    paint: "#eef2f6",
    sheenColor: "#d6e8ff",
    caliper: "#e02424",
    rimColor: "#2c313b",
    metalness: 0.68,
    roughness: 0.14,
    iridescence: 0.18,
    wheelBaseHalf: 1.32,
    trackHalf: 0.92,
    bodyLift: 0.18,
    wheelRadius: 0.35,
    exhaustSpread: 0.16,
    hasOemMaterials: false,
  },
  {
    id: "osiris",
    label: "Pagani Huayra",
    url: "/models/cars/osiris.glb",
    pos: [18.2, 33.158, 20.5],
    yaw: -0.62,
    paint: "#cdd5df",
    sheenColor: "#f5fbff",
    caliper: "#f2c12e",
    rimColor: "#a2acb8",
    metalness: 0.86,
    roughness: 0.11,
    iridescence: 0.14,
    wheelBaseHalf: 1.36,
    trackHalf: 0.88,
    bodyLift: 0.19,
    wheelRadius: 0.35,
    exhaustSpread: 0.1,
    hasOemMaterials: true,
  },
  {
    id: "turismor",
    label: "LaFerrari",
    url: "/models/cars/turismor.glb",
    pos: [23.8, 33.158, 23.8],
    yaw: -0.62,
    paint: "#b81118",
    sheenColor: "#ff4824",
    caliper: "#f2c12e",
    rimColor: "#2c3138",
    metalness: 0.74,
    roughness: 0.13,
    iridescence: 0.12,
    wheelBaseHalf: 1.33,
    trackHalf: 0.89,
    bodyLift: 0.19,
    wheelRadius: 0.35,
    exhaustSpread: 0.52,
    hasOemMaterials: false,
  },
  {
    id: "adder",
    label: "Bugatti Veyron",
    url: "/models/cars/adder.glb",
    pos: [15.5, 33.158, 26.8],
    yaw: -0.62,
    paint: "#11469c",
    sheenColor: "#3ea6ff",
    caliper: "#f5c430",
    rimColor: "#cdd5e0",
    metalness: 0.82,
    roughness: 0.12,
    iridescence: 0.16,
    wheelBaseHalf: 1.34,
    trackHalf: 0.88,
    bodyLift: 0.19,
    wheelRadius: 0.35,
    exhaustSpread: 0.14,
    hasOemMaterials: true,
  },
  {
    id: "zentorno",
    label: "Lamborghini Sesto Elemento",
    url: "/models/cars/zentorno.glb",
    pos: [21.2, 33.158, 30.2],
    yaw: -0.62,
    paint: "#1b1f26",
    sheenColor: "#ff6a22",
    caliper: "#f05a14",
    rimColor: "#252932",
    metalness: 0.62,
    roughness: 0.2,
    iridescence: 0.1,
    wheelBaseHalf: 1.31,
    trackHalf: 0.87,
    bodyLift: 0.19,
    wheelRadius: 0.35,
    exhaustSpread: 0.44,
    hasOemMaterials: true,
  },
  {
    id: "t20",
    label: "McLaren",
    url: "/models/cars/t20.glb",
    pos: [14.0, 33.158, 31.0],
    yaw: -0.62,
    paint: "#e8630c",
    sheenColor: "#ffb838",
    caliper: "#f26b16",
    rimColor: "#262b33",
    metalness: 0.76,
    roughness: 0.13,
    iridescence: 0.16,
    wheelBaseHalf: 1.33,
    trackHalf: 0.89,
    bodyLift: 0.19,
    wheelRadius: 0.35,
    exhaustSpread: 0.18,
    hasOemMaterials: true,
  },
];

function createCarShadowTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, h * 0.48);
  grad.addColorStop(0.0, "rgba(0, 0, 0, 0.72)");
  grad.addColorStop(0.55, "rgba(0, 0, 0, 0.36)");
  grad.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Multi-part forged 10-spoke supercar wheel with grooved tread, ceramic rotor & Brembo caliper */
function SupercarWheel({
  position,
  radius,
  width,
  rimColor,
  caliperColor,
  isRightSide,
  tirePBR,
  rotorTex,
}: {
  position: [number, number, number];
  radius: number;
  width: number;
  rimColor: string;
  caliperColor: string;
  isRightSide: boolean;
  tirePBR: { normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };
  rotorTex: THREE.CanvasTexture;
}) {
  const rimR = radius * 0.72;
  const outSign = isRightSide ? 1 : -1;

  return (
    <group position={position}>
      {/* Grooved Michelin-style performance tire */}
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, width, 36]} />
        <meshStandardMaterial
          color="#131519"
          normalMap={tirePBR.normalMap}
          normalScale={new THREE.Vector2(1.4, 1.4)}
          roughnessMap={tirePBR.roughnessMap}
          roughness={0.88}
          metalness={0.04}
        />
      </mesh>
      <mesh position={[outSign * (width * 0.43), 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[radius * 0.87, radius * 0.125, 10, 32]} />
        <meshStandardMaterial color="#16191e" roughness={0.82} metalness={0.05} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[rimR, rimR, width * 1.01, 28]} />
        <meshStandardMaterial color="#0a0c10" roughness={0.55} metalness={0.55} />
      </mesh>
      <mesh position={[outSign * (width * 0.48), 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[rimR * 0.96, 0.017, 12, 32]} />
        <meshPhysicalMaterial color={rimColor} metalness={0.94} roughness={0.12} clearcoat={0.8} envMapIntensity={2.2} />
      </mesh>
      <mesh position={[outSign * (width * 0.505), 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[rimR * 0.985, 0.006, 8, 32]} />
        <meshStandardMaterial color="#e4eaf2" metalness={0.98} roughness={0.08} />
      </mesh>
      {[0, 0.628, 1.256, 1.885, 2.513].map((ang, i) => (
        <mesh key={i} position={[outSign * (width * 0.43), 0, 0]} rotation={[ang, 0, 0]}>
          <boxGeometry args={[0.024, rimR * 1.88, 0.028]} />
          <meshPhysicalMaterial color={rimColor} metalness={0.92} roughness={0.16} clearcoat={0.6} />
        </mesh>
      ))}
      <mesh position={[outSign * (width * 0.475), 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.056, 0.068, 0.05, 18]} />
        <meshStandardMaterial color={caliperColor} metalness={0.78} roughness={0.22} />
      </mesh>
      <mesh position={[outSign * (width * 0.502), 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.028, 0.032, 0.02, 12]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.1} />
      </mesh>
      <mesh position={[outSign * (width * 0.16), 0, 0]} rotation={[0, outSign > 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
        <circleGeometry args={[rimR * 0.78, 28]} />
        <meshStandardMaterial map={rotorTex} metalness={0.82} roughness={0.34} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[outSign * (width * 0.21), 0.05, -rimR * 0.58]}>
        <boxGeometry args={[0.08, 0.17, 0.1]} />
        <meshPhysicalMaterial color={caliperColor} metalness={0.4} roughness={0.22} clearcoat={0.95} />
      </mesh>
    </group>
  );
}

function SupercarInstance({
  spec,
  shadowTex,
  tirePBR,
  rotorTex,
  carbonPBR,
  flakeNormal,
}: {
  spec: SupercarSpec;
  shadowTex: THREE.CanvasTexture;
  tirePBR: { normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };
  rotorTex: THREE.CanvasTexture;
  carbonPBR: ReturnType<typeof getCarbonFiberPBR>;
  flakeNormal: THREE.CanvasTexture;
}) {
  const { scene } = useGLTF(spec.url);

  const prepared = useMemo(() => {
    const root = scene.clone(true);
    root.name = `supercar_${spec.id}`;

    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    box.getSize(size);
    const yBaseLift = isFinite(box.min.y) ? -box.min.y : 0;

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(spec.paint),
      metalness: spec.metalness,
      roughness: spec.roughness,
      normalMap: flakeNormal,
      normalScale: new THREE.Vector2(0.085, 0.085),
      clearcoat: 1.0,
      clearcoatRoughness: 0.024,
      iridescence: spec.iridescence,
      iridescenceIOR: 1.38,
      sheen: 0.18,
      sheenColor: new THREE.Color(spec.sheenColor),
      envMapIntensity: 2.15,
      side: THREE.DoubleSide,
    });

    const carbonMat = new THREE.MeshPhysicalMaterial({
      map: carbonPBR.map,
      normalMap: carbonPBR.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: carbonPBR.roughnessMap,
      metalness: 0.38,
      roughness: 0.42,
      clearcoat: 0.88,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.55,
      side: THREE.DoubleSide,
    });

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#071019"),
      metalness: 0.15,
      roughness: 0.03,
      clearcoat: 1.0,
      clearcoatRoughness: 0.015,
      ior: 1.52,
      reflectivity: 0.98,
      envMapIntensity: 3.1,
      transparent: true,
      opacity: 0.52, // translucent so real OEM interior leather/Alcantara/dials show through!
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const redGlassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#c01218"),
      emissive: new THREE.Color("#ff1c22"),
      emissiveIntensity: 0.85,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });

    const chromeMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color("#ebf1f8"),
      metalness: 0.98,
      roughness: 0.06,
      clearcoat: 1.0,
      envMapIntensity: 2.6,
      side: THREE.DoubleSide,
    });

    const carCenterY = (box.min.y + box.max.y) * 0.5;
    const carCenterZ = (box.min.z + box.max.z) * 0.5;
    let meshIdx = 0;

    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const m = obj as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;

      const std = m.material as THREE.MeshStandardMaterial;
      const mname = `${std?.name || ""} ${m.name || ""}`.toLowerCase();

      // Mode A: Cars WITH REAL decoded Gen9 .ytd OEM manufacturer textures!
      if (spec.hasOemMaterials) {
        if (std?.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
          std.map.anisotropy = 8;
        }
        if (mname.includes("glass_red")) {
          m.material = redGlassMat;
        } else if (mname.includes("glass") || mname.includes("window") || mname.includes("optic") || mname.includes("vetro")) {
          m.castShadow = false;
          m.renderOrder = 6;
          m.material = glassMat;
        } else if (mname.includes("carbon")) {
          m.material = carbonMat;
        } else if (
          mname.includes("headlight") ||
          mname.includes("rear_light") ||
          mname.includes("vehiclelights") ||
          mname.includes("bullet_lights") ||
          mname.includes("venem_lights") ||
          mname.includes("reversinglight") ||
          mname.includes("display") ||
          mname.includes("dials")
        ) {
          // Real glowing OEM lights, dashboards & HUD screens!
          if (std) {
            std.emissive = new THREE.Color(mname.includes("rear") ? "#ff3828" : "#fff5e0");
            std.emissiveMap = std.map ?? null;
            std.emissiveIntensity = mname.includes("dials") || mname.includes("display") ? 1.5 : 1.85;
            std.roughness = 0.14;
            std.envMapIntensity = 1.6;
            std.side = THREE.DoubleSide;
            std.needsUpdate = true;
          }
        } else if (
          mname.includes("body_paint") ||
          mname.includes("carpaint") ||
          mname.includes("paint_ao") ||
          mname.includes("template") ||
          mname.includes("showskin") ||
          mname.includes("smallspecmap") ||
          mname.includes("bodymisc") ||
          mname.includes("roof_panel")
        ) {
          // Two-stage metallic pearl clearcoat paint over any OEM AO/detail map!
          m.material = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(spec.paint),
            map: mname.includes("paint_ao") ? std?.map ?? null : null,
            normalMap: flakeNormal,
            normalScale: new THREE.Vector2(0.085, 0.085),
            metalness: spec.metalness,
            roughness: spec.roughness,
            clearcoat: 1.0,
            clearcoatRoughness: 0.024,
            iridescence: spec.iridescence,
            iridescenceIOR: 1.38,
            sheen: 0.18,
            sheenColor: new THREE.Color(spec.sheenColor),
            envMapIntensity: 2.15,
            side: THREE.DoubleSide,
          });
        } else if (
          mname.includes("chrome") ||
          mname.includes("aluminium") ||
          mname.includes("light_metal") ||
          mname.includes("bolts") ||
          mname.includes("radiator") ||
          mname.includes("pedali")
        ) {
          if (std?.map) {
            std.metalness = 0.94;
            std.roughness = 0.14;
            std.envMapIntensity = 2.3;
            std.side = THREE.DoubleSide;
            std.needsUpdate = true;
          } else {
            m.material = chromeMat;
          }
        } else if (std?.map) {
          // Preserve REAL OEM textures: leather, Alcantara, stitching, badges, grilles, speakers, calipers!
          std.metalness = mname.includes("caliper") || mname.includes("calliper") || mname.includes("grille") || mname.includes("badge") ? 0.65 : 0.12;
          std.roughness = mname.includes("leather") || mname.includes("alcantara") || mname.includes("headliner") || mname.includes("stitching") || mname.includes("seat") ? 0.78 : 0.42;
          std.envMapIntensity = 1.05;
          std.side = THREE.DoubleSide;
          std.needsUpdate = true;
        } else {
          m.material = mname.includes("black") || mname.includes("grey") ? carbonMat : bodyMat;
        }
        meshIdx++;
        return;
      }

      // Mode B: Fallback heuristic for turismor/entity2 (unmapped Gen9 textures)
      const mb = new THREE.Box3().setFromObject(m);
      const ms = new THREE.Vector3();
      const mc = new THREE.Vector3();
      mb.getSize(ms);
      mb.getCenter(mc);

      const isLargestBody = ms.length() > size.length() * 0.42;
      const isCabinGlass =
        !isLargestBody &&
        mc.y > carCenterY + size.y * 0.12 &&
        Math.abs(mc.x) < size.x * 0.25 &&
        ms.x > size.x * 0.35 &&
        ms.z > 0.25 &&
        ms.z < size.z * 0.55 &&
        Math.abs(mc.z - carCenterZ) < size.z * 0.36;

      if (isCabinGlass) {
        m.material = glassMat;
      } else if (isLargestBody) {
        m.material = bodyMat;
      } else if (mc.y < box.min.y + size.y * 0.26) {
        m.material = carbonMat;
      } else if (meshIdx % 7 === 3 && ms.length() < size.length() * 0.22) {
        m.material = chromeMat;
      } else if (mc.y >= carCenterY - size.y * 0.05) {
        m.material = bodyMat;
      } else {
        m.material = carbonMat;
      }
      meshIdx++;
    });

    root.position.y = yBaseLift + spec.bodyLift;
    return root;
  }, [scene, spec, carbonPBR, flakeNormal]);

  useEffect(() => {
    return () => disposeObjectGPU(prepared);
  }, [prepared]);

  const wr = spec.wheelRadius;
  const wb = spec.wheelBaseHalf;
  const tr = spec.trackHalf;
  const ex = spec.exhaustSpread;

  return (
    <group name={`car_slot_${spec.id}`} position={spec.pos} rotation={[0, spec.yaw, 0]}>
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.55, 5.15]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.88} />
      </mesh>

      {/* Subtle LED DRLs / taillights + quad titanium exhaust tips */}
      {[-0.64, 0.64].map((hx, i) => (
        <group key={`hl-${i}`} position={[hx, 0.56, 2.02]}>
          <mesh>
            <boxGeometry args={[0.31, 0.028, 0.05]} />
            <meshBasicMaterial color="#eef7ff" />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <sphereGeometry args={[0.022, 12, 12]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      ))}
      {[-0.62, 0.62].map((tx, i) => (
        <mesh key={`tl-${i}`} position={[tx, 0.62, -2.14]}>
          <boxGeometry args={[0.36, 0.03, 0.045]} />
          <meshBasicMaterial color="#ff2026" />
        </mesh>
      ))}
      {[-ex - 0.06, -ex + 0.06, ex - 0.06, ex + 0.06].map((px, i) => (
        <group key={`ex-${i}`} position={[px, 0.31, -2.16]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.042, 0.044, 0.14, 16, 1, true]} />
            <meshStandardMaterial color="#b4c0cc" metalness={0.96} roughness={0.14} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.037, 0.037, 0.06, 12]} />
            <meshBasicMaterial color="#090a0c" />
          </mesh>
        </group>
      ))}

      <SupercarWheel position={[-tr, wr, wb]} radius={wr} width={0.27} rimColor={spec.rimColor} caliperColor={spec.caliper} isRightSide={false} tirePBR={tirePBR} rotorTex={rotorTex} />
      <SupercarWheel position={[tr, wr, wb]} radius={wr} width={0.27} rimColor={spec.rimColor} caliperColor={spec.caliper} isRightSide={true} tirePBR={tirePBR} rotorTex={rotorTex} />
      <SupercarWheel position={[-tr, wr + 0.01, -wb]} radius={wr + 0.01} width={0.33} rimColor={spec.rimColor} caliperColor={spec.caliper} isRightSide={false} tirePBR={tirePBR} rotorTex={rotorTex} />
      <SupercarWheel position={[tr, wr + 0.01, -wb]} radius={wr + 0.01} width={0.33} rimColor={spec.rimColor} caliperColor={spec.caliper} isRightSide={true} tirePBR={tirePBR} rotorTex={rotorTex} />

      <primitive object={prepared} />
    </group>
  );
}

export function ExteriorSupercars() {
  const shadowTex = useMemo(() => createCarShadowTexture(), []);
  const tirePBR = useMemo(() => getTireTreadPBR(), []);
  const rotorTex = useMemo(() => getBrakeRotorTexture(), []);
  const carbonPBR = useMemo(() => getCarbonFiberPBR(), []);
  const flakeNormal = useMemo(() => getMetallicFlakeNormal(), []);

  useEffect(() => {
    return () => shadowTex.dispose();
  }, [shadowTex]);

  return (
    <group name="StarkCourtyardSupercars">
      {SUPERCAR_LINEUP.map((spec) => (
        <Suspense key={spec.id} fallback={null}>
          <SupercarInstance
            spec={spec}
            shadowTex={shadowTex}
            tirePBR={tirePBR}
            rotorTex={rotorTex}
            carbonPBR={carbonPBR}
            flakeNormal={flakeNormal}
          />
        </Suspense>
      ))}
    </group>
  );
}
