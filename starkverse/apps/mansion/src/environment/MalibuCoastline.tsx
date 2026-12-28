"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getCoastalRockPBR, getMountainTerrainPBR } from "@/systems/proceduralPBR";
import { useMansionStore } from "@/stores/useMansionStore";

function pseudoNoise(x: number, z: number): number {
  const s1 = Math.sin(x * 0.0045 + z * 0.0031) * Math.cos(z * 0.0052 - x * 0.0021);
  const s2 = Math.sin(x * 0.013 - z * 0.011) * 0.45;
  const s3 = Math.cos(x * 0.029 + z * 0.027) * 0.2;
  return s1 + s2 + s3;
}

/** Multi-octave ridged noise for sharp Santa Monica canyon ridges & natural gullies */
function ridgedMountainNoise(x: number, z: number): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 0.0038;
  let px = x;
  let pz = z;
  for (let i = 0; i < 4; i++) {
    const n = Math.sin(px * freq + Math.cos(pz * freq * 0.85)) * Math.cos(pz * freq - Math.sin(px * freq * 0.72));
    const ridge = 1.0 - Math.abs(n);
    sum += ridge * ridge * amp;
    // Rotate domain per octave to prevent repetitive grid/striping
    const rx = px * 0.8 - pz * 0.6;
    const rz = px * 0.6 + pz * 0.8;
    px = rx + 117.3;
    pz = rz - 83.7;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum;
}

function sampleMountainHeight(wx: number, wz: number): number {
  const distFromPeninsula = Math.hypot((wx - 95) * 0.9, wz * 1.15);
  const shorelineX = 232 + Math.sin(wz * 0.0032) * 85 + Math.cos(wz * 0.0075) * 35;
  const inland = wx - shorelineX;
  if (inland <= -38 || distFromPeninsula <= 188) return -16.0;

  const t = Math.max(0, (inland + 38) / 520);
  const ridged = ridgedMountainNoise(wx, wz);
  const macro = pseudoNoise(wx * 0.85, wz * 0.85);
  const crags = Math.abs(pseudoNoise(wx * 2.8, wz * 2.8)) * 14.0;
  const coastalClearance = THREE.MathUtils.smoothstep(distFromPeninsula, 188, 295);

  const rawY =
    -6.0 +
    Math.pow(t, 1.18) * 132.0 +
    ridged * 76.0 * Math.min(1.0, t * 1.8) +
    macro * 22.0 +
    crags * Math.min(1.0, t * 1.6);

  return rawY * coastalClearance - (1 - coastalClearance) * 14.0;
}

/** Instanced Coastal Chaparral & Oak Scrub dotting the Santa Monica hillsides (2 draw calls!) */
function MountainChaparralScrub() {
  const bushRef = useRef<THREE.InstancedMesh>(null);
  const spots = useMemo(() => {
    const arr: { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number; color: THREE.Color }[] = [];
    const palette = [
      new THREE.Color("#3b4d2e"),
      new THREE.Color("#4b5c36"),
      new THREE.Color("#5a623c"),
      new THREE.Color("#2f4026"),
      new THREE.Color("#635f3e"),
    ];
    let seed = 9137;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 240; i++) {
      const wz = -360 + rand() * 720;
      const sxLine = 232 + Math.sin(wz * 0.0032) * 85 + Math.cos(wz * 0.0075) * 35;
      const wx = sxLine + 24 + rand() * 290;
      const wy = sampleMountainHeight(wx, wz);
      if (wy < 9 || wy > 98) continue;
      const sc = 2.4 + rand() * 4.2;
      arr.push({
        x: wx,
        y: wy - 0.6,
        z: wz,
        sx: sc * (0.9 + rand() * 0.5),
        sy: sc * (0.55 + rand() * 0.35),
        sz: sc * (0.9 + rand() * 0.5),
        ry: rand() * Math.PI * 2,
        color: palette[Math.floor(rand() * palette.length)],
      });
    }
    return arr;
  }, []);

  useEffect(() => {
    const mesh = bushRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    spots.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.ry, 0);
      dummy.scale.set(s.sx, s.sy, s.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, s.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [spots]);

  return (
    <instancedMesh ref={bushRef} args={[undefined, undefined, spots.length]} frustumCulled>
      <dodecahedronGeometry args={[1.0, 0]} />
      <meshStandardMaterial roughness={0.94} metalness={0.0} />
    </instancedMesh>
  );
}

/**
 * Instanced California Fan Palms (2 draw calls total for 34 full coastal palms!)
 */
function CoastalPalmGroves() {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const crownRef = useRef<THREE.InstancedMesh>(null);

  const spots = useMemo(() => {
    const arr: { x: number; y: number; z: number; s: number; tilt: number; yaw: number }[] = [];
    for (let i = 0; i < 34; i++) {
      const z = -220 + i * 13.5;
      const shorelineX = 248 + Math.sin(z * 0.0032) * 82 + Math.cos(z * 0.0075) * 32;
      const x = shorelineX + 18 + ((i * 37) % 24);
      arr.push({
        x,
        y: 3.5 + ((i * 19) % 10) * 0.65,
        z,
        s: 0.85 + ((i * 23) % 10) * 0.06,
        tilt: ((i % 5) - 2) * 0.04,
        yaw: (i * 1.7) % (Math.PI * 2),
      });
    }
    return arr;
  }, []);

  useEffect(() => {
    if (!trunkRef.current || !crownRef.current) return;
    const dummy = new THREE.Object3D();
    spots.forEach((p, i) => {
      dummy.position.set(p.x, p.y + 4.8 * p.s, p.z);
      dummy.rotation.set(p.tilt, p.yaw, -p.tilt * 0.5);
      dummy.scale.set(p.s, p.s, p.s);
      dummy.updateMatrix();
      trunkRef.current!.setMatrixAt(i, dummy.matrix);

      dummy.position.set(p.x + p.tilt * 2.2, p.y + 9.4 * p.s, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(p.s * 1.15, p.s * 0.72, p.s * 1.15);
      dummy.updateMatrix();
      crownRef.current!.setMatrixAt(i, dummy.matrix);
    });
    trunkRef.current.instanceMatrix.needsUpdate = true;
    crownRef.current.instanceMatrix.needsUpdate = true;
  }, [spots]);

  return (
    <group name="MalibuPalmGroves">
      <instancedMesh ref={trunkRef} args={[undefined, undefined, spots.length]} frustumCulled>
        <cylinderGeometry args={[0.18, 0.34, 9.8, 7]} />
        <meshStandardMaterial color="#6e5640" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={crownRef} args={[undefined, undefined, spots.length]} frustumCulled>
        <icosahedronGeometry args={[2.6, 1]} />
        <meshStandardMaterial color="#3c6234" roughness={0.85} />
      </instancedMesh>
    </group>
  );
}

/**
 * GTA V Pacific Bluffs / Malibu Coastline:
 * - Layered sedimentary sandstone mountains, golden sandy beach cove & chaparral ridges
 * - Sculpted offshore sea-stack rock formations (multi-octave vertex displacement)
 * - Pacific Coast Highway (PCH) coastal ribbon curving along the bluff base
 * - Instanced California palm groves
 */
/** Cycle 3: Distant Luxury Yachts gently bobbing in the Pacific swell off Malibu */
function PacificYachts() {
  const g1 = useRef<THREE.Group>(null);
  const g2 = useRef<THREE.Group>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (g1.current) {
      g1.current.position.y = 0.7 + Math.sin(t * 0.9) * 0.25;
      g1.current.rotation.z = Math.sin(t * 0.7) * 0.035;
    }
    if (g2.current) {
      g2.current.position.y = 0.65 + Math.cos(t * 0.8) * 0.22;
      g2.current.rotation.z = Math.cos(t * 0.65) * 0.03;
    }
  });
  return (
    <group name="PacificYachts">
      {[
        { ref: g1, pos: [-165, 0.7, -145] as [number, number, number], rot: 0.45, sc: 1.0 },
        { ref: g2, pos: [-220, 0.65, 115] as [number, number, number], rot: -0.35, sc: 0.82 },
      ].map((y, idx) => (
        <group key={idx} ref={y.ref} position={y.pos} rotation={[0, y.rot, 0]} scale={y.sc}>
          <mesh position={[0, 0.9, 0]}>
            <boxGeometry args={[18, 1.9, 4.6]} />
            <meshStandardMaterial color="#f2f5f8" roughness={0.22} metalness={0.1} />
          </mesh>
          <mesh position={[-1.5, 2.5, 0]}>
            <boxGeometry args={[10.5, 1.5, 3.6]} />
            <meshStandardMaterial color="#e8eef4" roughness={0.25} />
          </mesh>
          <mesh position={[-1.5, 2.55, 0]}>
            <boxGeometry args={[9.2, 0.55, 3.72]} />
            <meshBasicMaterial color="#16293d" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Cycle 3: Warm glimmering distant Malibu beachfront villa lights at Sunset/Night */
function ShorelineLights() {
  const timeOfDay = useMansionStore((s) => s.timeOfDay);
  const lights = useMemo(() => {
    const arr: [number, number, number][] = [];
    for (let i = 0; i < 28; i++) {
      const z = -290 + i * 22;
      const sx = 248 + Math.sin(z * 0.0032) * 82 + Math.cos(z * 0.0075) * 32 + 16;
      arr.push([sx, 11 + ((i * 7) % 10) * 1.4, z]);
    }
    return arr;
  }, []);

  if (timeOfDay === "day") return null;
  return (
    <group name="MalibuShorelineLights">
      {lights.map((pos, i) => (
        <mesh key={i} position={pos}>
          <sphereGeometry args={[0.9, 6, 6]} />
          <meshBasicMaterial color={i % 3 === 0 ? "#ffe2b8" : "#ffbe7a"} />
        </mesh>
      ))}
    </group>
  );
}

export function MalibuCoastline() {
  const terrainRockPBR = useMemo(() => {
    const p = getMountainTerrainPBR();
    const map = p.map.clone();
    const normalMap = p.normalMap.clone();
    const roughnessMap = p.roughnessMap.clone();
    map.repeat.set(46, 46);
    normalMap.repeat.set(46, 46);
    roughnessMap.repeat.set(46, 46);
    map.needsUpdate = true;
    normalMap.needsUpdate = true;
    roughnessMap.needsUpdate = true;
    return { map, normalMap, roughnessMap };
  }, []);

  // Dedicated high-resolution tiling PBR for sea-stack boulders (NO 22x22 mipmap mush!)
  const boulderRockPBR = useMemo(() => {
    const p = getCoastalRockPBR();
    const map = p.map.clone();
    const normalMap = p.normalMap.clone();
    const roughnessMap = p.roughnessMap.clone();
    map.repeat.set(3.2, 2.2);
    normalMap.repeat.set(3.2, 2.2);
    roughnessMap.repeat.set(3.2, 2.2);
    map.needsUpdate = true;
    normalMap.needsUpdate = true;
    roughnessMap.needsUpdate = true;
    return { map, normalMap, roughnessMap };
  }, []);

  useEffect(() => {
    return () => {
      terrainRockPBR.map.dispose();
      terrainRockPBR.normalMap.dispose();
      terrainRockPBR.roughnessMap.dispose();
      boulderRockPBR.map.dispose();
      boulderRockPBR.normalMap.dispose();
      boulderRockPBR.roughnessMap.dispose();
    };
  }, [terrainRockPBR, boulderRockPBR]);

  const terrainGeo = useMemo(() => {
    const width = 2000;
    const depth = 2200;
    const segW = 156;
    const segD = 172;
    const geo = new THREE.PlaneGeometry(width, depth, segW, segD);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + 840;
      const wz = pos.getZ(i);
      pos.setX(i, wx);
      pos.setY(i, sampleMountainHeight(wx, wz));
    }

    // Compute accurate normals FIRST so slope drives realistic exposed rock vs chaparral biomes!
    geo.computeVertexNormals();
    const norm = geo.attributes.normal as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    const wetSand = new THREE.Color("#9e8b6d");
    const drySand = new THREE.Color("#d9c39b");
    const dryGrass = new THREE.Color("#9d8d63");
    const chaparralDark = new THREE.Color("#3c4c2f");
    const chaparralSage = new THREE.Color("#5c6844");
    const sandstoneCliff = new THREE.Color("#a58d70");
    const canyonShale = new THREE.Color("#6b5f52");
    const ridgeRock = new THREE.Color("#b4a38a");
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const y = pos.getY(i);
      const wz = pos.getZ(i);
      const slope = 1.0 - Math.max(0, norm.getY(i));
      const patch = Math.sin(wx * 0.017 + wz * 0.013) * Math.cos(wz * 0.021 - wx * 0.011) * 0.5 + 0.5;
      const gullyAO = THREE.MathUtils.clamp(0.76 + ridgedMountainNoise(wx, wz) * 0.34, 0.72, 1.08);

      if (y < 1.5) {
        tmp.copy(wetSand);
      } else if (y < 6.0) {
        tmp.copy(drySand);
      } else {
        // Organic mix of dark olive scrub, sage chaparral, and golden coastal foothill grass
        const scrub = tmp.copy(chaparralDark).lerp(chaparralSage, patch);
        if (y < 32.0) {
          scrub.lerp(dryGrass, (1.0 - (y - 6.0) / 26.0) * 0.65);
        }
        // Steep slopes expose fractured Malibu sandstone & dark canyon shale!
        const cliffFactor = THREE.MathUtils.smoothstep(slope, 0.16, 0.44);
        const cliffCol = patch > 0.45 ? sandstoneCliff : canyonShale;
        scrub.lerp(cliffCol, cliffFactor * 0.92);

        // High sunlit ridge lines expose dusty warm limestone
        if (y > 88.0) {
          scrub.lerp(ridgeRock, THREE.MathUtils.smoothstep(y, 88.0, 165.0) * 0.62);
        }
      }

      colors[i * 3 + 0] = tmp.r * gullyAO;
      colors[i * 3 + 1] = tmp.g * gullyAO;
      colors[i * 3 + 2] = tmp.b * gullyAO;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return geo;
  }, []);

  // High-detail sculpted craggy coastal sea-stack rock with wet dark tidal line + sandstone/granite vertex shading
  const rockGeo = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 52, 36);
    const p = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(p.count * 3);

    const wetBase = new THREE.Color("#26292d");
    const dampSlate = new THREE.Color("#4f4c46");
    const drySandstone = new THREE.Color("#8f7f6a");
    const sunCrest = new THREE.Color("#b4a38a");
    const lichen = new THREE.Color("#6b6e52");
    const tmp = new THREE.Color();

    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);

      // Multi-octave ridged geological displacement for realistic fractured coastal cliffs
      const r1 = 1.0 - Math.abs(Math.sin(x * 2.8 + z * 2.1 + 0.4));
      const r2 = 1.0 - Math.abs(Math.cos(y * 3.7 - x * 3.2 + z * 1.4));
      const r3 = Math.sin(x * 6.8 + y * 5.2 - z * 6.1) * 0.5 + 0.5;
      const strata = Math.sin(y * 12.0 + r1 * 1.4) * 0.045;
      const disp = 0.78 + r1 * 0.24 + r2 * 0.16 + r3 * 0.09 + strata;

      // Broaden base, sharpen craggy top ridge
      const baseSpread = y < 0.1 ? 1.16 : THREE.MathUtils.lerp(1.05, 0.78, Math.max(0, y));
      const nx = x * disp * baseSpread;
      const ny = y * (y < 0 ? 0.55 : 1.08 + r1 * 0.14);
      const nz = z * disp * baseSpread;
      p.setXYZ(i, nx, ny, nz);

      // Vertex color layering: glossy dark wet tidal band -> damp slate -> warm dry rock -> sun-bleached crest
      const h = THREE.MathUtils.clamp((ny + 0.35) / 1.4, 0, 1);
      if (h < 0.28) {
        tmp.copy(wetBase).lerp(dampSlate, h / 0.28);
      } else if (h < 0.65) {
        tmp.copy(dampSlate).lerp(drySandstone, (h - 0.28) / 0.37);
      } else {
        tmp.copy(drySandstone).lerp(sunCrest, (h - 0.65) / 0.35);
      }
      // Subtle coastal lichen on upper horizontal facets
      if (h > 0.58 && r3 > 0.62) {
        tmp.lerp(lichen, (r3 - 0.62) * 0.7);
      }
      // Natural crevice darkening
      const ao = THREE.MathUtils.clamp(0.72 + (r1 * 0.18 + r2 * 0.14), 0.65, 1.06);
      colors[i * 3 + 0] = tmp.r * ao;
      colors[i * 3 + 1] = tmp.g * ao;
      colors[i * 3 + 2] = tmp.b * ao;
    }

    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, []);

  const seaStacks = useMemo(
    () => [
      { pos: [-118, 1.5, -108] as [number, number, number], s: [16, 11, 12] as [number, number, number], ry: 0.4 },
      { pos: [-140, 0.5, -90] as [number, number, number], s: [9, 6, 8] as [number, number, number], ry: 1.2 },
      { pos: [-96, 1.2, 130] as [number, number, number], s: [20, 12, 14] as [number, number, number], ry: 2.1 },
      { pos: [-68, 0.6, 155] as [number, number, number], s: [10, 6, 9] as [number, number, number], ry: 0.8 },
      { pos: [-188, 2.8, 18] as [number, number, number], s: [18, 14, 14] as [number, number, number], ry: 1.6 },
      { pos: [196, 0.2, -165] as [number, number, number], s: [12, 5, 10] as [number, number, number], ry: 0.2 },
    ],
    []
  );

  // Pacific Coast Highway ribbon curving cleanly along the distant Malibu shoreline
  const pchGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let z = -340; z <= 340; z += 40) {
      const sx = 248 + Math.sin(z * 0.0032) * 82 + Math.cos(z * 0.0075) * 32 + 12;
      pts.push(new THREE.Vector3(sx, 7.2, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.TubeGeometry(curve, 48, 3.8, 4, false);
    tube.scale(1, 0.14, 1);
    return tube;
  }, []);

  return (
    <group name="MalibuCoastlineGroup">
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial
          vertexColors
          map={terrainRockPBR.map}
          normalMap={terrainRockPBR.normalMap}
          normalScale={new THREE.Vector2(1.6, 1.6)}
          roughnessMap={terrainRockPBR.roughnessMap}
          roughness={0.92}
          metalness={0.02}
        />
      </mesh>

      {/* Distant PCH Highway Ribbon */}
      <mesh geometry={pchGeo} position={[0, 6.2, 0]} receiveShadow>
        <meshStandardMaterial color="#34383d" roughness={0.9} metalness={0.05} />
      </mesh>

      <CoastalPalmGroves />
      <PacificYachts />
      <ShorelineLights />

      {seaStacks.map((st, idx) => (
        <mesh
          key={idx}
          geometry={rockGeo}
          position={st.pos}
          scale={st.s}
          rotation={[0, st.ry, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            vertexColors
            map={boulderRockPBR.map}
            normalMap={boulderRockPBR.normalMap}
            normalScale={new THREE.Vector2(2.6, 2.6)}
            roughnessMap={boulderRockPBR.roughnessMap}
            roughness={0.86}
            metalness={0.04}
          />
        </mesh>
      ))}
    </group>
  );
}
