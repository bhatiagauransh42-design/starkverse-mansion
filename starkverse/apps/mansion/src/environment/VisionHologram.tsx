"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Vision Mind Stone Projection & Rotating Golden Neural Hologram
 * Mathematically aligned to the exact GTA V GLB transforms in interior_workshop_garage.glb:
 *   - Medical cradle table (stark_under_props05): pt [9.815, 21.728, -5.882], yaw +1.2446 rad (+71.3 deg)
 *     Local LONG axis = Z (2.172m), local SHORT width = X (0.951m), top surface y = 22.250
 *   - Pillow (stark_under_props03): center [10.619, 22.342, -5.627] (head end along +local Z)
 *   - Vision body (stark_under_props18): min [8.620, 22.261, -6.811], max [10.956, 22.646, -4.962]
 */

const MIND_STONE_POS = new THREE.Vector3(10.45, 22.58, -5.68);
const HOLO_CENTER_POS = new THREE.Vector3(10.12, 23.16, -5.78);
const TABLE_ORIGIN: [number, number, number] = [9.815, 22.02, -5.882];
const TABLE_YAW = 1.2446; // Exact quaternion yaw from stark_under_props05 (+71.3 deg)

function createGlowSpriteTexture(inner: string, mid: string, outer: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, inner);
  grad.addColorStop(0.28, mid);
  grad.addColorStop(0.62, outer);
  grad.addColorStop(1.0, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const BEAM_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BEAM_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float verticalFade = smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.2, vUv.y);
    float tipHot = pow(max(0.0, 1.0 - vUv.y), 3.0) * 0.65;
    float rim = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.45);
    float rays = 0.68 + 0.32 * sin(vUv.x * 75.398 + uTime * 1.4) * sin(vUv.x * 31.416 - uTime * 0.8);
    float shimmer = 0.9 + 0.1 * sin(vUv.y * 46.0 - uTime * 4.0);

    vec3 hotCore = vec3(1.0, 0.88, 0.48);
    vec3 amber = vec3(1.0, 0.58, 0.08);
    vec3 col = mix(amber, hotCore, tipHot + rim * 0.28);

    float alpha = (verticalFade * 0.48 + tipHot * 0.28) * rim * rays * shimmer;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.62));
  }
`;

const SHELL_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SHELL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  void main() {
    float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewDir))), 2.5);
    float scan = 0.82 + 0.18 * sin(vLocalPos.y * 54.0 - uTime * 3.0);
    vec3 col = mix(vec3(1.0, 0.56, 0.06), vec3(1.0, 0.86, 0.42), fresnel);
    gl_FragColor = vec4(col, clamp(fresnel * 0.42 * scan, 0.0, 0.52));
  }
`;

export function VisionHologram({ visible }: { visible: boolean }) {
  const holoGroupRef = useRef<THREE.Group>(null);
  const innerCoreRef = useRef<THREE.Mesh>(null);
  const midMeshRef = useRef<THREE.Mesh>(null);
  const outerMeshRef = useRef<THREE.Mesh>(null);
  const ringRefs = useRef<(THREE.Mesh | null)[]>([]);
  const particlesRef = useRef<THREE.Points>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  const glowTex = useMemo(
    () =>
      createGlowSpriteTexture(
        "rgba(255, 240, 180, 0.95)",
        "rgba(255, 172, 36, 0.58)",
        "rgba(255, 110, 6, 0.12)"
      ),
    []
  );

  const particleTex = useMemo(
    () =>
      createGlowSpriteTexture(
        "rgba(255, 242, 184, 1.0)",
        "rgba(255, 188, 52, 0.65)",
        "rgba(255, 130, 10, 0.0)"
      ),
    []
  );

  // Volumetric cone connecting Mind Stone forehead -> Hologram sphere center
  const beamTransform = useMemo(() => {
    const dir = new THREE.Vector3().subVectors(HOLO_CENTER_POS, MIND_STONE_POS);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(MIND_STONE_POS, HOLO_CENTER_POS).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize()
    );
    return { pos: mid, quat, len };
  }, []);

  const beamMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: BEAM_VERTEX_SHADER,
        fragmentShader: BEAM_FRAGMENT_SHADER,
        uniforms: { uTime: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    []
  );

  const shellMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SHELL_VERTEX_SHADER,
        fragmentShader: SHELL_FRAGMENT_SHADER,
        uniforms: { uTime: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    []
  );

  // Tight, crisp golden synaptic particle cloud confined inside & just around the sphere
  const particleGeo = useMemo(() => {
    const count = 480;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cHot = new THREE.Color("#ffec9c");
    const cGold = new THREE.Color("#ffc43d");
    const cAmber = new THREE.Color("#ff9d1f");

    let seed = 42109;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < count; i++) {
      const u = rand();
      const v = rand();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const band = rand();
      const r =
        band < 0.42
          ? 0.12 + rand() * 0.14
          : band < 0.85
            ? 0.25 + rand() * 0.14
            : 0.38 + rand() * 0.1;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const mixCol = band < 0.42 ? cHot : band < 0.85 ? cGold : cAmber;
      colors[i * 3] = mixCol.r;
      colors[i * 3 + 1] = mixCol.g;
      colors[i * 3 + 2] = mixCol.b;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return geo;
  }, []);

  const ringSpecs = useMemo(
    () => [
      { r: 0.43, tube: 0.007, arc: Math.PI * 1.58, rot: [0.35, 0.2, 0.15] as [number, number, number], speed: [0.06, 0.3, 0.08], color: "#ffd566", opacity: 0.82 },
      { r: 0.385, tube: 0.005, arc: Math.PI * 2, rot: [-0.95, 0.4, 0.25] as [number, number, number], speed: [-0.14, 0.2, -0.05], color: "#ffb228", opacity: 0.68 },
      { r: 0.345, tube: 0.009, arc: Math.PI * 1.38, rot: [1.35, -0.2, 0.6] as [number, number, number], speed: [0.08, -0.26, 0.16], color: "#ffe596", opacity: 0.88 },
      { r: 0.31, tube: 0.0045, arc: Math.PI * 2, rot: [0.18, 0.75, -0.5] as [number, number, number], speed: [0.22, 0.12, -0.14], color: "#ffa21c", opacity: 0.62 },
      { r: 0.275, tube: 0.006, arc: Math.PI * 1.72, rot: [-0.4, -0.6, 1.1] as [number, number, number], speed: [-0.16, -0.32, 0.1], color: "#ffdc78", opacity: 0.76 },
      { r: 0.475, tube: 0.0038, arc: Math.PI * 1.28, rot: [1.05, 0.55, -0.2] as [number, number, number], speed: [0.05, 0.14, 0.11], color: "#ffc245", opacity: 0.5 },
    ],
    []
  );

  useEffect(() => {
    return () => {
      glowTex.dispose();
      particleTex.dispose();
      beamMat.dispose();
      shellMat.dispose();
      particleGeo.dispose();
    };
  }, [glowTex, particleTex, beamMat, shellMat, particleGeo]);

  useFrame((state, delta) => {
    if (!visible) return;
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    beamMat.uniforms.uTime.value = t;
    shellMat.uniforms.uTime.value = t;

    if (holoGroupRef.current) {
      holoGroupRef.current.position.y = HOLO_CENTER_POS.y + Math.sin(t * 1.35) * 0.015;
    }
    if (innerCoreRef.current) {
      innerCoreRef.current.rotation.y += dt * 0.4;
      innerCoreRef.current.rotation.x += dt * 0.16;
    }
    if (midMeshRef.current) {
      midMeshRef.current.rotation.y -= dt * 0.22;
      midMeshRef.current.rotation.z += dt * 0.11;
    }
    if (outerMeshRef.current) {
      outerMeshRef.current.rotation.y += dt * 0.09;
    }
    ringRefs.current.forEach((mesh, i) => {
      if (!mesh) return;
      const sp = ringSpecs[i].speed;
      mesh.rotation.x += dt * sp[0];
      mesh.rotation.y += dt * sp[1];
      mesh.rotation.z += dt * sp[2];
    });
    if (particlesRef.current) {
      particlesRef.current.rotation.y += dt * 0.14;
    }
    if (lightRef.current) {
      lightRef.current.intensity = 3.6 + Math.sin(t * 2.8) * 0.45;
    }
  });

  if (!visible) return null;

  return (
    <group name="VisionMindStoneHologram">
      {/* Controlled warm golden-amber light casting glow onto Vision's face & chest */}
      <pointLight
        ref={lightRef}
        position={[10.22, 22.98, -5.74]}
        color="#ffba49"
        intensity={3.6}
        distance={5.2}
        decay={2}
      />

      {/* Forehead Mind Stone emissive gem + halo */}
      <mesh position={MIND_STONE_POS}>
        <sphereGeometry args={[0.022, 16, 16]} />
        <meshBasicMaterial color="#fff3b8" />
      </mesh>
      <sprite position={MIND_STONE_POS} scale={[0.17, 0.17, 1]}>
        <spriteMaterial
          map={glowTex}
          color="#ffca52"
          transparent
          opacity={0.9}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Volumetric golden projection cone shooting from forehead up to hologram sphere */}
      <mesh
        position={beamTransform.pos}
        quaternion={beamTransform.quat}
        material={beamMat}
      >
        <cylinderGeometry args={[0.27, 0.02, beamTransform.len, 32, 1, true]} />
      </mesh>

      {/* Multi-layered rotating golden/amber neural hologram sphere */}
      <group ref={holoGroupRef} position={HOLO_CENTER_POS}>
        {/* Inner glowing lattice core */}
        <mesh ref={innerCoreRef}>
          <icosahedronGeometry args={[0.15, 2]} />
          <meshBasicMaterial
            color="#ffe694"
            wireframe
            transparent
            opacity={0.72}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Soft inner core glow sprite */}
        <sprite scale={[0.52, 0.52, 1]}>
          <spriteMaterial
            map={glowTex}
            color="#ffaa22"
            transparent
            opacity={0.28}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>

        {/* Counter-rotating mid neural synaptic lattice */}
        <mesh ref={midMeshRef}>
          <icosahedronGeometry args={[0.25, 3]} />
          <meshBasicMaterial
            color="#ffb62e"
            wireframe
            transparent
            opacity={0.32}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Outer geodesic wireframe shell */}
        <mesh ref={outerMeshRef}>
          <sphereGeometry args={[0.33, 24, 14]} />
          <meshBasicMaterial
            color="#ff9918"
            wireframe
            transparent
            opacity={0.2}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Soft Fresnel rim-glow holographic shell */}
        <mesh material={shellMat}>
          <sphereGeometry args={[0.35, 32, 24]} />
        </mesh>

        {/* 6 concentric tilted golden orbital rings */}
        {ringSpecs.map((ring, i) => (
          <mesh
            key={i}
            ref={(el) => {
              ringRefs.current[i] = el;
            }}
            rotation={ring.rot}
          >
            <torusGeometry args={[ring.r, ring.tube, 8, 72, ring.arc]} />
            <meshBasicMaterial
              color={ring.color}
              transparent
              opacity={ring.opacity}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        ))}

        {/* Fine golden synaptic particle cloud */}
        <points ref={particlesRef} geometry={particleGeo}>
          <pointsMaterial
            map={particleTex}
            size={0.022}
            vertexColors
            transparent
            opacity={0.82}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            sizeAttenuation
          />
        </points>
      </group>

      {/* Cool cyan LED strips tucked flush along the table's LONG side rails (local Z axis!) */}
      <group position={TABLE_ORIGIN} rotation={[0, TABLE_YAW, 0]}>
        {/* Left side rail LED strip */}
        <mesh position={[-0.455, 0.125, 0]}>
          <boxGeometry args={[0.016, 0.018, 1.52]} />
          <meshBasicMaterial color="#42e0ff" transparent opacity={0.86} />
        </mesh>
        {/* Right side rail LED strip */}
        <mesh position={[0.455, 0.125, 0]}>
          <boxGeometry args={[0.016, 0.018, 1.52]} />
          <meshBasicMaterial color="#42e0ff" transparent opacity={0.86} />
        </mesh>
        {/* Subtle head-end cyan accent bar */}
        <mesh position={[0, 0.125, 0.96]}>
          <boxGeometry args={[0.56, 0.016, 0.016]} />
          <meshBasicMaterial color="#58ebff" transparent opacity={0.82} />
        </mesh>
        {/* Gentle cool under-table glow (no floor whiteout) */}
        <pointLight
          position={[0, -0.18, 0.1]}
          color="#30cfff"
          intensity={0.65}
          distance={2.6}
          decay={2}
        />
      </group>
    </group>
  );
}
