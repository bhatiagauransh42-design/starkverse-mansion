import * as THREE from "three";

export const TIME_PROFILES = {
  day: {
    sunPos: new THREE.Vector3(95, 110, 75),
    sunColor: "#fff8eb",
    sunIntensity: 3.1,
    hemiSky: "#9bd2ff",
    hemiGround: "#6e5d4b",
    hemiIntensity: 0.88,
    skyTop: "#1f62b5",
    skyHorizon: "#b8dcf2",
    fogColor: "#b8d6ea",
    fogDensity: 0.0014,
    oceanDeep: "#072a45",
    oceanShallow: "#187092",
    exposure: 1.02,
    nightFactor: 0.0,
  },
  sunset: {
    sunPos: new THREE.Vector3(-180, 26, -120),
    sunColor: "#ff9b52",
    sunIntensity: 3.3,
    hemiSky: "#7aa0d4",
    hemiGround: "#473026",
    hemiIntensity: 0.65,
    skyTop: "#1a2b56",
    skyHorizon: "#ec8f62",
    fogColor: "#c9856b",
    fogDensity: 0.0016,
    oceanDeep: "#081f36",
    oceanShallow: "#1b5873",
    exposure: 0.98,
    nightFactor: 0.65,
  },
  night: {
    sunPos: new THREE.Vector3(-110, 75, -130),
    sunColor: "#89b2f0",
    sunIntensity: 0.72,
    hemiSky: "#1c2d52",
    hemiGround: "#0a0f18",
    hemiIntensity: 0.42,
    skyTop: "#030712",
    skyHorizon: "#10213d",
    fogColor: "#081222",
    fogDensity: 0.0022,
    oceanDeep: "#020b16",
    oceanShallow: "#072033",
    exposure: 0.96,
    nightFactor: 1.65,
  },
};

export function createEnvironment(scene, renderer, mats) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  // Dynamic Sky Dome Shader
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(TIME_PROFILES.sunset.skyTop) },
    uHorizonColor: { value: new THREE.Color(TIME_PROFILES.sunset.skyHorizon) },
    uSunDir: { value: TIME_PROFILES.sunset.sunPos.clone().normalize() },
    uSunColor: { value: new THREE.Color(TIME_PROFILES.sunset.sunColor) },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.55));
        float sunAmt = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
        col += uSunColor * (pow(sunAmt, 380.0) * 3.5 + pow(sunAmt, 14.0) * 0.42);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 20), skyMat);
  scene.add(skyDome);

  // Night Starfield
  const starPos = [];
  for (let i = 0; i < 1600; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.85);
    const r = 900;
    starPos.push(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) + 40, r * Math.sin(phi) * Math.sin(theta));
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: "#e6f2ff", size: 1.8, transparent: true, opacity: 0.85 }));
  scene.add(stars);

  // Soft sunlit coastal clouds
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({ color: "#ffd2b4", transparent: true, opacity: 0.3, depthWrite: false });
  [
    [-220, 110, -200, 130, 18, 45],
    [130, 125, -290, 165, 22, 55],
    [-310, 95, 110, 145, 18, 48],
    [240, 118, 175, 135, 20, 44],
  ].forEach(([x, y, z, sx, sy, sz]) => {
    const c = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), cloudMat);
    c.position.set(x, y, z);
    c.scale.set(sx, sy, sz);
    clouds.add(c);
  });
  scene.add(clouds);

  // Animated GLSL Pacific Ocean with Shoreline Surf Foam
  const oceanUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: TIME_PROFILES.sunset.sunPos.clone().normalize() },
    uSunColor: { value: new THREE.Color(TIME_PROFILES.sunset.sunColor) },
    uDeep: { value: new THREE.Color(TIME_PROFILES.sunset.oceanDeep) },
    uShallow: { value: new THREE.Color(TIME_PROFILES.sunset.oceanShallow) },
    uFog: { value: new THREE.Color(TIME_PROFILES.sunset.fogColor) },
  };
  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFog;
      varying vec3 vWorldPos;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float wh(vec2 p, float t) {
        return sin(p.x * 0.07 + t * 1.1) * 0.35 + sin(p.y * 0.09 - t * 0.85) * 0.28 + noise(p * 0.16 + vec2(t * 0.3, -t * 0.22)) * 0.48 + noise(p * 0.55 - vec2(t * 0.5, t * 0.32)) * 0.18;
      }
      void main() {
        vec2 p = vWorldPos.xz;
        float e = 0.5;
        float h0 = wh(p, uTime);
        vec3 N = normalize(vec3(h0 - wh(p + vec2(e, 0), uTime), e * 1.9, h0 - wh(p + vec2(0, e), uTime)));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.8);
        float distCliff = length(p - vec2(18.0, 0.0));
        float shallow = smoothstep(140.0, 38.0, distCliff);
        vec3 base = mix(uDeep, uShallow, shallow * 0.78 + fres * 0.22);
        vec3 skyRef = mix(uShallow * 1.5, uFog, 0.7);
        vec3 col = mix(base, skyRef, clamp(fres * 0.86, 0.0, 0.9));
        // Animated white shoreline surf hugging the cliff base
        float surfWave = sin(distCliff * 0.24 - uTime * 2.2 + noise(p * 0.12) * 4.0) * 0.5 + 0.5;
        float surf = smoothstep(0.66, 0.92, surfWave) * smoothstep(72.0, 32.0, distCliff) * smoothstep(16.0, 30.0, distCliff) * 0.58;
        col = mix(col, vec3(0.95, 0.98, 1.0), surf);
        vec3 H = normalize(L + V);
        col += uSunColor * (pow(max(dot(N, H), 0.0), 260.0) * 2.5 + pow(max(dot(N, H), 0.0), 30.0) * 0.26);
        float fogF = smoothstep(220.0, 1100.0, length(cameraPosition - vWorldPos));
        gl_FragColor = vec4(mix(col, uFog, fogF), 1.0);
      }
    `,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(3200, 3200), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -24;
  scene.add(ocean);

  // Malibu Coastal Bluff Peninsula beneath the mansion (sea level Y=-24, mansion deck Y=0)
  const bluffGeo = new THREE.CylinderGeometry(30, 56, 26, 28, 8);
  const bPos = bluffGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const y = bPos.getY(i);
    const z = bPos.getZ(i);
    if (y < 12) {
      const ang = Math.atan2(z, x);
      const ridge = 1 + Math.sin(ang * 5) * 0.12 + Math.cos(ang * 9 + y * 0.2) * 0.08;
      bPos.setX(i, x * ridge);
      bPos.setZ(i, z * ridge);
    }
  }
  bluffGeo.computeVertexNormals();
  const bluff = new THREE.Mesh(bluffGeo, mats.cliff);
  bluff.position.set(16, -13.1, 0);
  bluff.receiveShadow = true;
  scene.add(bluff);

  // Inland Malibu Mountains curving north/south along the coast
  const mtnGroup = new THREE.Group();
  [
    [130, -8, -110, 95, 58, 95],
    [165, 6, 15, 115, 76, 110],
    [135, -6, 130, 90, 54, 92],
    [-90, -21, -95, 14, 9, 11],
    [-110, -22, 82, 16, 10, 12],
  ].forEach(([x, y, z, sx, sy, sz]) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 2), mats.cliff);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.receiveShadow = true;
    mtnGroup.add(m);
  });
  scene.add(mtnGroup);

  // Sun & Hemisphere Lights
  const sun = new THREE.DirectionalLight("#ff9b52", 3.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -45;
  sun.shadow.camera.right = 45;
  sun.shadow.camera.top = 45;
  sun.shadow.camera.bottom = -45;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const hemi = new THREE.HemisphereLight("#7aa0d4", "#473026", 0.65);
  scene.add(hemi);

  // Real-life 360° HDRI reflection baking from actual sky dome + sun + ocean + cliff bounce
  let currentEnvRT = null;
  function bakeReflections(prof) {
    const envScene = new THREE.Scene();
    const envSky = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), skyMat);
    envScene.add(envSky);
    const oceanBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120),
      new THREE.MeshBasicMaterial({ color: prof.oceanShallow })
    );
    oceanBounce.rotation.x = -Math.PI / 2;
    oceanBounce.position.y = -15;
    envScene.add(oceanBounce);
    const nextRT = pmrem.fromScene(envScene, 0.02);
    if (currentEnvRT) currentEnvRT.dispose();
    currentEnvRT = nextRT;
    scene.environment = nextRT.texture;
  }

  function applyTime(mode) {
    const p = TIME_PROFILES[mode];
    skyUniforms.uTopColor.value.set(p.skyTop);
    skyUniforms.uHorizonColor.value.set(p.skyHorizon);
    skyUniforms.uSunDir.value.copy(p.sunPos).normalize();
    skyUniforms.uSunColor.value.set(p.sunColor);

    oceanUniforms.uSunDir.value.copy(p.sunPos).normalize();
    oceanUniforms.uSunColor.value.set(p.sunColor);
    oceanUniforms.uDeep.value.set(p.oceanDeep);
    oceanUniforms.uShallow.value.set(p.oceanShallow);
    oceanUniforms.uFog.value.set(p.fogColor);

    scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);
    sun.position.copy(p.sunPos);
    sun.color.set(p.sunColor);
    sun.intensity = p.sunIntensity;
    hemi.color.set(p.hemiSky);
    hemi.groundColor.set(p.hemiGround);
    hemi.intensity = p.hemiIntensity;
    renderer.toneMappingExposure = p.exposure;

    stars.visible = mode === "night";
    clouds.visible = mode !== "night";
    cloudMat.color.set(mode === "sunset" ? "#ffd2b4" : "#ffffff");

    bakeReflections(p);
    renderer.shadowMap.needsUpdate = true;
    return p;
  }

  applyTime("sunset");

  return {
    sun,
    hemi,
    applyTime,
    update(dt) {
      oceanUniforms.uTime.value += dt;
      clouds.rotation.y += dt * 0.004;
    },
  };
}
