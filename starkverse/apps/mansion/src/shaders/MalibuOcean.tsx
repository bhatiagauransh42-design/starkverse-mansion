"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { LIGHTING_PROFILES } from "@/config/graphics";
import { useMansionStore } from "@/stores/useMansionStore";

const VERT = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyZenith;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;

  varying vec3 vWorldPos;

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
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = p * 2.07 + vec2(13.1, 7.7);
      a *= 0.5;
    }
    return v;
  }

  // Smooth multi-directional ocean swells + crisp capillary wave ripples
  float waveHeight(vec2 p, float t, float detailFade) {
    float h = 0.0;
    // Long rolling Pacific swells
    h += sin(dot(p, vec2(0.048, 0.022)) + t * 1.05) * 0.55;
    h += sin(dot(p, vec2(-0.032, 0.058)) + t * 0.85) * 0.42;
    h += sin(dot(p, vec2(0.088, -0.054)) + t * 1.32) * 0.24;
    // Mid choppy swells
    h += noise(p * 0.13 + vec2(t * 0.28, -t * 0.21)) * 0.46;
    h += noise(p * 0.29 - vec2(t * 0.42, t * 0.31)) * 0.24 * detailFade;
    // Crisp high-frequency capillary ripples (faded with distance so horizon stays glossy, not grainy)
    h += noise(p * 0.82 + vec2(-t * 0.68, t * 0.52)) * 0.11 * detailFade;
    return h;
  }

  // Distance to a sea-stack rock footprint for realistic turquoise shallows & white foam rings
  float rockDist(vec2 p, vec2 center, float radius) {
    return length(p - center) - radius;
  }

  void main() {
    vec2 p = vWorldPos.xz;
    float camDist = length(cameraPosition - vWorldPos);
    float detailFade = 1.0 - smoothstep(140.0, 520.0, camDist);

    float eps = 0.42 + smoothstep(80.0, 420.0, camDist) * 0.7;
    float h0 = waveHeight(p, uTime, detailFade);
    float hx = waveHeight(p + vec2(eps, 0.0), uTime, detailFade);
    float hz = waveHeight(p + vec2(0.0, eps), uTime, detailFade);
    vec3 N = normalize(vec3(h0 - hx, eps * 1.55, h0 - hz));

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);
    vec3 R = reflect(-V, N);

    // Physical water Schlick Fresnel (F0 = 0.02 -> crisp grazing mirror reflections!)
    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = 0.04 + 0.96 * pow(1.0 - ndotv, 4.2);

    // True analytic sky dome + drifting cloud reflection along R!
    float skyUp = clamp(R.y, 0.0, 1.0);
    vec3 skyReflect = mix(uFogColor * 1.08, uSkyZenith * 1.25, pow(skyUp, 0.52));
    // Drifting sunlit coastal clouds mirrored in the ocean surface
    vec2 cloudUv = R.xz / (R.y + 0.22) * 0.9 + vec2(uTime * 0.012, -uTime * 0.008);
    float cloud = smoothstep(0.54, 0.84, fbm(cloudUv * 2.1));
    vec3 cloudCol = mix(uFogColor * 1.15, vec3(1.0, 0.99, 0.97), 0.78);
    skyReflect = mix(skyReflect, cloudCol, cloud * smoothstep(0.02, 0.28, skyUp) * 0.52);

    // Coastal shallow turquoise band around mansion peninsula, beach cove & every sea stack
    float distToIsland = length(p - vec2(45.0, 0.0));
    float shorelineX = 232.0 + sin(p.y * 0.0032) * 85.0 + cos(p.y * 0.0075) * 35.0;
    float distToBeach = abs(p.x - shorelineX);

    float minRockD = rockDist(p, vec2(-118.0, -108.0), 15.0);
    minRockD = min(minRockD, rockDist(p, vec2(-140.0, -90.0), 8.2));
    minRockD = min(minRockD, rockDist(p, vec2(-96.0, 130.0), 18.0));
    minRockD = min(minRockD, rockDist(p, vec2(-68.0, 155.0), 9.0));
    minRockD = min(minRockD, rockDist(p, vec2(-188.0, 18.0), 16.5));
    minRockD = min(minRockD, rockDist(p, vec2(196.0, -165.0), 10.5));

    float shallowIsland = smoothstep(260.0, 58.0, distToIsland);
    float shallowBeach = smoothstep(140.0, 14.0, distToBeach);
    float shallowRocks = smoothstep(32.0, -2.0, minRockD);
    float shallowMask = max(max(shallowIsland, shallowBeach), shallowRocks * 0.9);

    // Rich sapphire deep water -> vibrant Malibu turquoise shallows
    vec3 baseWater = mix(uDeepColor * 0.82, uShallowColor * 1.15, shallowMask * 0.82);

    // Subsurface turquoise sunlight glow glowing through lifted wave crests
    float sss = pow(max(dot(V, -L + N * 0.45), 0.0), 3.0) * smoothstep(0.45, 1.35, h0) * 0.42;
    baseWater += vec3(0.06, 0.56, 0.64) * sss;

    // Combine deep/shallow water with crisp mirror-like sky & cloud reflection
    vec3 col = mix(baseWater, skyReflect, clamp(fresnel * 0.92, 0.06, 0.94));

    // Double-band animated shoreline surf foam + lacy rock-hugging crash rings!
    float nFoam = fbm(p * 0.14 + vec2(uTime * 0.08, -uTime * 0.05));
    float surfIsland = smoothstep(0.62, 0.92, sin(distToIsland * 0.22 - uTime * 2.2 + nFoam * 5.0) * 0.5 + 0.5)
      * smoothstep(138.0, 62.0, distToIsland) * smoothstep(38.0, 66.0, distToIsland) * 0.62;
    float surfBeach = smoothstep(0.65, 0.94, sin(distToBeach * 0.28 - uTime * 2.4 + nFoam * 5.0) * 0.5 + 0.5)
      * smoothstep(65.0, 10.0, distToBeach) * 0.56;

    // Tight lacy white surf ring hugging every sea stack rock
    float rockRing = smoothstep(11.0, 0.4, minRockD) * smoothstep(-4.0, 0.2, minRockD);
    float rockPulse = 0.58 + 0.42 * sin(minRockD * 0.95 - uTime * 2.8 + nFoam * 4.5);
    float rockFoam = rockRing * (0.48 + 0.52 * smoothstep(0.28, 0.72, nFoam)) * rockPulse * 0.95;

    // Occasional crisp wind whitecaps
    float whitecap = smoothstep(1.05, 1.48, h0 + nFoam * 0.25) * 0.24 * detailFade;

    float totalFoam = clamp(surfIsland + surfBeach + rockFoam + whitecap, 0.0, 0.88);
    col = mix(col, vec3(0.95, 0.98, 1.0), totalFoam);

    // Crisp sun disc reflection & sparkling dual-lobe ocean glitter path
    float sunAlign = max(dot(R, L), 0.0);
    float sunGlintTight = pow(sunAlign, 420.0) * 3.4;
    float sunGlintMid = pow(sunAlign, 64.0) * 0.42;
    float sunSheenBroad = pow(sunAlign, 12.0) * 0.09;
    col += uSunColor * (sunGlintTight + sunGlintMid + sunSheenBroad);

    // Smooth atmospheric horizon blend
    float fogFactor = smoothstep(uFogNear, uFogFar, camDist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function MalibuOcean() {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const timeOfDay = useMansionStore((s) => s.timeOfDay);
  const profile = LIGHTING_PROFILES[timeOfDay];

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(...profile.sunPosition).normalize() },
      uSunColor: { value: new THREE.Color(profile.sunColor) },
      uSkyZenith: { value: new THREE.Color(profile.hemiSky) },
      uDeepColor: { value: new THREE.Color(profile.oceanDeep) },
      uShallowColor: { value: new THREE.Color(profile.oceanShallow) },
      uFogColor: { value: new THREE.Color(profile.fogColor) },
      uFogNear: { value: profile.fogNear },
      uFogFar: { value: profile.fogFar },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useFrame((_, delta) => {
    if (!matRef.current) return;
    const u = matRef.current.uniforms;
    u.uTime.value += Math.min(delta, 0.05);
    u.uSunDir.value.set(...profile.sunPosition).normalize();
    u.uSunColor.value.set(profile.sunColor);
    u.uSkyZenith.value.set(profile.hemiSky);
    u.uDeepColor.value.set(profile.oceanDeep);
    u.uShallowColor.value.set(profile.oceanShallow);
    u.uFogColor.value.set(profile.fogColor);
    u.uFogNear.value = profile.fogNear;
    u.uFogFar.value = profile.fogFar;
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
      <planeGeometry args={[2800, 2800, 1, 1]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={VERT}
        fragmentShader={FRAG}
        uniforms={uniforms}
        depthWrite
      />
    </mesh>
  );
}
