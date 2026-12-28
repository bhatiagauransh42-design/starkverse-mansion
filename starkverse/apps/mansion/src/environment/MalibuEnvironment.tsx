"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, Stars } from "@react-three/drei";
import * as THREE from "three";
import { GRAPHICS_PRESETS, LIGHTING_PROFILES } from "@/config/graphics";
import { useMansionStore } from "@/stores/useMansionStore";

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uZenithColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uCloudTint;
  uniform float uNightFactor;

  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.05;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, 0.0, 1.0);

    // Rich GTA V atmospheric gradient (Rayleigh zenith -> warm coastal horizon)
    vec3 sky = mix(uHorizonColor, uZenithColor, pow(h, 0.52));

    // Mie forward sun scattering & solar disk
    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
    float halo = pow(sunDot, 10.0) * 0.45 * (1.0 - uNightFactor * 0.7);
    float corona = pow(sunDot, 90.0) * 0.75 * (1.0 - uNightFactor * 0.5);
    float disk = smoothstep(0.9990, 0.9996, sunDot) * 4.0 * (1.0 - uNightFactor * 0.6);
    sky += uSunColor * (halo + corona + disk);

    // Animated layered Malibu coastal clouds (1 single zero-overhead GPU shader!)
    if (dir.y > 0.025) {
      vec2 uv = dir.xz / (dir.y + 0.16) * 1.45;
      float c1 = fbm(uv + vec2(uTime * 0.012, -uTime * 0.006));
      float c2 = fbm(uv * 2.2 - vec2(uTime * 0.018, uTime * 0.008));
      float density = smoothstep(0.46, 0.78, c1 * 0.75 + c2 * 0.35);
      density *= smoothstep(0.025, 0.22, dir.y) * smoothstep(0.95, 0.55, dir.y);

      // Sun-lit silver/golden cloud rim lighting
      float rim = mix(0.62, 1.18, pow(sunDot, 3.0));
      vec3 cloudCol = mix(uHorizonColor * 0.92, uCloudTint * rim, clamp(c2 + 0.25, 0.0, 1.0));
      sky = mix(sky, cloudCol, density * (0.68 - uNightFactor * 0.42));
    }

    gl_FragColor = vec4(sky, 1.0);
  }
`;

/** Subtle gliding coastal seabirds over the Pacific cliffside */
function CoastalSeabirds() {
  const groupRef = useRef<THREE.Group>(null);
  const birds = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        radius: 68 + i * 14,
        height: 46 + (i % 3) * 8,
        speed: 0.11 + (i % 4) * 0.025,
        phase: i * 0.95,
      })),
    []
  );

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.children.forEach((child, i) => {
      const b = birds[i];
      const ang = t * b.speed + b.phase;
      child.position.set(
        -25 + Math.cos(ang) * b.radius,
        b.height + Math.sin(t * 1.4 + b.phase) * 1.8,
        Math.sin(ang) * b.radius
      );
      child.rotation.y = -ang;
    });
  });

  return (
    <group ref={groupRef} name="CoastalSeabirds">
      {birds.map((_, i) => (
        <mesh key={i} rotation={[0, 0, 0.12]}>
          <boxGeometry args={[1.4, 0.06, 0.28]} />
          <meshBasicMaterial color="#e8eef4" />
        </mesh>
      ))}
    </group>
  );
}

export function MalibuEnvironment() {
  const timeOfDay = useMansionStore((s) => s.timeOfDay);
  const graphicsPreset = useMansionStore((s) => s.graphicsPreset);
  const shadowsEnabled = useMansionStore((s) => s.gfxOverrides.shadowsEnabled);
  const exposureMult = useMansionStore((s) => s.gfxOverrides.exposureMult);
  const profile = LIGHTING_PROFILES[timeOfDay];
  const gfx = GRAPHICS_PRESETS[graphicsPreset];
  const { gl } = useThree();
  const skyMatRef = useRef<THREE.ShaderMaterial>(null);

  useEffect(() => {
    gl.toneMappingExposure = profile.exposure * exposureMult;
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
  }, [gl, profile.exposure, exposureMult, timeOfDay, shadowsEnabled]);

  const skyPalette = useMemo(() => {
    if (timeOfDay === "day") {
      return {
        zenith: "#1b59a8",
        horizon: "#bfe0f5",
        cloud: "#ffffff",
        night: 0.0,
      };
    }
    if (timeOfDay === "sunset") {
      return {
        zenith: "#1d2c59",
        horizon: "#ea9466",
        cloud: "#ffdfbf",
        night: 0.2,
      };
    }
    return {
      zenith: "#030814",
      horizon: "#0f203b",
      cloud: "#2a3c58",
      night: 0.85,
    };
  }, [timeOfDay]);

  const skyUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(...profile.sunPosition).normalize() },
      uSunColor: { value: new THREE.Color(profile.sunColor) },
      uZenithColor: { value: new THREE.Color(skyPalette.zenith) },
      uHorizonColor: { value: new THREE.Color(skyPalette.horizon) },
      uCloudTint: { value: new THREE.Color(skyPalette.cloud) },
      uNightFactor: { value: skyPalette.night },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useFrame((_, delta) => {
    if (!skyMatRef.current) return;
    const u = skyMatRef.current.uniforms;
    u.uTime.value += Math.min(delta, 0.05);
    u.uSunDir.value.set(...profile.sunPosition).normalize();
    u.uSunColor.value.set(profile.sunColor);
    u.uZenithColor.value.set(skyPalette.zenith);
    u.uHorizonColor.value.set(skyPalette.horizon);
    u.uCloudTint.value.set(skyPalette.cloud);
    u.uNightFactor.value = skyPalette.night;
  });

  const envRes = Math.max(256, gfx.envResolution);

  return (
    <>
      <color attach="background" args={[profile.fogColor]} />
      <fog attach="fog" args={[profile.fogColor, profile.fogNear, profile.fogFar]} />

      {/* GTA V-Grade Atmospheric Sky & Animated Coastal Cloud Dome */}
      <mesh name="MalibuSkyDome" scale={[1, 1, 1]}>
        <sphereGeometry args={[1050, 32, 20]} />
        <shaderMaterial
          ref={skyMatRef}
          vertexShader={SKY_VERT}
          fragmentShader={SKY_FRAG}
          uniforms={skyUniforms}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {timeOfDay === "night" ? (
        <Stars radius={420} depth={80} count={2600} factor={3.4} saturation={0.18} fade speed={0.3} />
      ) : (
        <CoastalSeabirds />
      )}

      <hemisphereLight
        args={[profile.hemiSky, profile.hemiGround, profile.hemiIntensity]}
      />

      <directionalLight
        position={profile.sunPosition}
        color={profile.sunColor}
        intensity={profile.sunIntensity}
        castShadow={shadowsEnabled}
        shadow-mapSize={[gfx.shadowMapSize, gfx.shadowMapSize]}
        shadow-camera-left={-120}
        shadow-camera-right={120}
        shadow-camera-top={120}
        shadow-camera-bottom={-120}
        shadow-camera-near={10}
        shadow-camera-far={550}
        shadow-bias={-0.0008}
        shadow-normalBias={0.08}
      />

      {/* Exterior Architectural Uplighting & Glowing Infinity Pool Underwater Light */}
      {profile.nightLights > 0 && (
        <group name="ExteriorNightUplights">
          <pointLight position={[0, 36, 0]} color="#ffd9a8" intensity={profile.nightLights * 42} distance={60} decay={2} />
          <pointLight position={[12, 34, -46]} color="#00d8f5" intensity={profile.nightLights * 38} distance={34} decay={2} />
          <pointLight position={[7.1, 37.2, 25.6]} color="#ffe0b5" intensity={profile.nightLights * 32} distance={26} decay={2} />
          <pointLight position={[-12, 34, -22]} color="#8ed8ff" intensity={profile.nightLights * 24} distance={46} decay={2} />
          <pointLight position={[18, 35, 16]} color="#ffcf96" intensity={profile.nightLights * 30} distance={50} decay={2} />
        </group>
      )}

      {/* Architectural Driveway & Statue Plaza Bollard Lights (match Star Mansion 2.0.1a showcase) */}
      <group name="ArchitecturalBollards">
        {[
          [13.5, 33.4, 21.5], [13.5, 33.4, 29.8], [0.8, 33.4, 21.5], [0.8, 33.4, 29.8],
          [7.1, 33.4, 18.2], [7.1, 33.4, 33.2], [18.5, 33.4, 12.0], [26.0, 33.4, 6.0],
        ].map(([bx, by, bz], idx) => (
          <group key={idx} position={[bx, by, bz]}>
            <mesh>
              <cylinderGeometry args={[0.07, 0.085, 0.85, 8]} />
              <meshStandardMaterial color="#1d242c" metalness={0.8} roughness={0.3} />
            </mesh>
            <mesh position={[0, 0.36, 0]}>
              <cylinderGeometry args={[0.072, 0.072, 0.18, 8]} />
              <meshBasicMaterial color={timeOfDay === "day" ? "#d9ecf5" : "#ffdba8"} />
            </mesh>
          </group>
        ))}
        {/* Subtle Underwater Turquoise Pool Glow Plane + Glowing Infinity Edge Trim */}
        <mesh position={[11.81, 31.82, -46.87]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[12.5, 12.5]} />
          <meshBasicMaterial
            color="#00c8e8"
            transparent
            opacity={timeOfDay === "night" ? 0.36 : 0.16}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[11.81, 31.96, -53.2]}>
          <boxGeometry args={[12.8, 0.08, 0.08]} />
          <meshBasicMaterial color={timeOfDay === "day" ? "#9ce8f5" : "#00dfff"} />
        </mesh>
      </group>

      {/* Balanced 360° Coastal Malibu HDRI for Crisp Glass, Water, Armor & Vision Reflections */}
      <Environment
        key={`${timeOfDay}_${envRes}`}
        resolution={envRes}
        frames={1}
        environmentIntensity={profile.envIntensity * 0.9}
      >
        <Lightformer
          form="rect"
          intensity={timeOfDay === "night" ? 0.3 : 1.2}
          color={profile.hemiSky}
          position={[0, 120, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[340, 340, 1]}
        />
        <Lightformer
          form="ring"
          intensity={timeOfDay === "night" ? 0.65 : 2.8}
          color={profile.sunColor}
          position={profile.sunPosition}
          scale={50}
          target={[0, 32, 0]}
        />
        <Lightformer
          form="rect"
          intensity={timeOfDay === "night" ? 0.18 : 0.92}
          color={profile.fogColor}
          position={[-180, 18, 0]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[360, 75, 1]}
        />
        <Lightformer
          form="rect"
          intensity={timeOfDay === "night" ? 0.12 : 0.72}
          color="#a89072"
          position={[180, 22, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[360, 75, 1]}
        />
        <Lightformer
          form="rect"
          intensity={timeOfDay === "night" ? 0.15 : 0.65}
          color={profile.oceanShallow}
          position={[0, -45, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[360, 360, 1]}
        />
      </Environment>
    </>
  );
}
