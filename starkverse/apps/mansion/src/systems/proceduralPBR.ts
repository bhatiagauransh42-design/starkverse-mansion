import * as THREE from "three";

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

const cache = new Map<string, PBRTextureSet>();

function hash2(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function tileNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const sx = xf * xf * (3 - 2 * xf);
  const sy = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % freq) + freq) % freq;
  const y0 = ((yi % freq) + freq) % freq;
  const x1 = (x0 + 1) % freq;
  const y1 = (y0 + 1) % freq;
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbmTile(u: number, v: number, baseFreq: number, seed: number): number {
  let val = 0;
  let amp = 0.5;
  let freq = baseFreq;
  for (let i = 0; i < 4; i++) {
    val += amp * tileNoise(u, v, freq, seed + i * 13);
    freq *= 2;
    amp *= 0.5;
  }
  return val;
}

function buildNormalFromHeight(height: Float32Array, size: number, strength: number): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      const dz = 1.0;
      const inv = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      const i = (y * size + x) * 4;
      d[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvasTex(canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1. Architectural Veined Travertine / Luxury Marble Floor (512x512 seamless)
 */
export function getMarblePBR(): PBRTextureSet {
  const key = "marble";
  if (cache.has(key)) return cache.get(key)!;
  const size = 512;
  const albedo = document.createElement("canvas");
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext("2d")!;
  const aImg = actx.createImageData(size, size);

  const rough = document.createElement("canvas");
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext("2d")!;
  const rImg = rctx.createImageData(size, size);

  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n = fbmTile(u, v, 4, 11);
      const vein = Math.pow(Math.abs(Math.sin((u * 2 + v * 1.5 + n * 2.2) * Math.PI * 2)), 0.38);
      // Subtle large-format luxury tile seams (2x2 per repeat)
      const seamX = Math.min((u * 2) % 1, 1 - ((u * 2) % 1));
      const seamY = Math.min((v * 2) % 1, 1 - ((v * 2) % 1));
      const isGrout = seamX < 0.008 || seamY < 0.008;

      const idx = y * size + x;
      const i = idx * 4;
      if (isGrout) {
        aImg.data[i] = 128;
        aImg.data[i + 1] = 125;
        aImg.data[i + 2] = 120;
        rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = 215;
        height[idx] = 0.15;
      } else {
        const tone = 195 + (vein - 0.5) * 48 + (n - 0.5) * 26;
        aImg.data[i] = Math.max(95, Math.min(242, Math.round(tone + 6)));
        aImg.data[i + 1] = Math.max(92, Math.min(238, Math.round(tone + 2)));
        aImg.data[i + 2] = Math.max(90, Math.min(234, Math.round(tone - 4)));
        const rv = Math.round(38 + (1 - vein) * 32 + n * 18); // glossy polished stone!
        rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
        height[idx] = 0.85 + vein * 0.1 + n * 0.05;
      }
      aImg.data[i + 3] = 255;
      rImg.data[i + 3] = 255;
    }
  }
  actx.putImageData(aImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  const set: PBRTextureSet = {
    map: makeCanvasTex(albedo, true),
    normalMap: buildNormalFromHeight(height, size, 2.2),
    roughnessMap: makeCanvasTex(rough, false),
  };
  cache.set(key, set);
  return set;
}

/**
 * 2. Architectural Cast Concrete (subtle formwork seams + fine aggregate)
 */
export function getConcretePBR(): PBRTextureSet {
  const key = "concrete";
  if (cache.has(key)) return cache.get(key)!;
  const size = 512;
  const albedo = document.createElement("canvas");
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext("2d")!;
  const aImg = actx.createImageData(size, size);

  const rough = document.createElement("canvas");
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext("2d")!;
  const rImg = rctx.createImageData(size, size);

  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n1 = fbmTile(u, v, 6, 37);
      const grain = hash2(x, y, 91) * 0.14;
      const seam = Math.min((v * 2) % 1, 1 - ((v * 2) % 1)) < 0.006 || Math.min((u * 2) % 1, 1 - ((u * 2) % 1)) < 0.005;
      const h = seam ? 0.25 : 0.65 + n1 * 0.22 + grain;
      const idx = y * size + x;
      const i = idx * 4;
      const tone = seam ? 155 : Math.round(196 + (n1 - 0.5) * 40 + (grain - 0.07) * 55);
      aImg.data[i] = Math.max(120, Math.min(238, tone + 2));
      aImg.data[i + 1] = Math.max(120, Math.min(236, tone));
      aImg.data[i + 2] = Math.max(118, Math.min(234, tone - 3));
      aImg.data[i + 3] = 255;

      const rv = seam ? 235 : Math.round(158 + n1 * 55 + grain * 45);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;
      height[idx] = h;
    }
  }
  actx.putImageData(aImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  const set: PBRTextureSet = {
    map: makeCanvasTex(albedo, true),
    normalMap: buildNormalFromHeight(height, size, 2.8),
    roughnessMap: makeCanvasTex(rough, false),
  };
  cache.set(key, set);
  return set;
}

/**
 * 3. Brushed Anodized Metal / Titanium (directional micro-grain)
 */
export function getBrushedMetalPBR(): PBRTextureSet {
  const key = "metal";
  if (cache.has(key)) return cache.get(key)!;
  const size = 256;
  const albedo = document.createElement("canvas");
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext("2d")!;
  const aImg = actx.createImageData(size, size);

  const rough = document.createElement("canvas");
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext("2d")!;
  const rImg = rctx.createImageData(size, size);

  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const streak = hash2(0, y, 123);
    for (let x = 0; x < size; x++) {
      const fine = hash2(x * 0.25, y, 77) * 0.25;
      const h = streak * 0.6 + fine;
      const idx = y * size + x;
      const i = idx * 4;
      const v = Math.round(92 + h * 46);
      aImg.data[i] = v;
      aImg.data[i + 1] = v + 4;
      aImg.data[i + 2] = v + 10;
      aImg.data[i + 3] = 255;

      const rv = Math.round(58 + (1 - h) * 52);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;
      height[idx] = h;
    }
  }
  actx.putImageData(aImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  const set: PBRTextureSet = {
    map: makeCanvasTex(albedo, true),
    normalMap: buildNormalFromHeight(height, size, 1.8),
    roughnessMap: makeCanvasTex(rough, false),
  };
  cache.set(key, set);
  return set;
}

/**
 * 4. Layered Malibu Sandstone Cliff & Coastal Scrub (512x512 seamless)
 */
export function getCoastalRockPBR(): PBRTextureSet {
  const key = "rock";
  if (cache.has(key)) return cache.get(key)!;
  const size = 512;
  const albedo = document.createElement("canvas");
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext("2d")!;
  const aImg = actx.createImageData(size, size);

  const rough = document.createElement("canvas");
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext("2d")!;
  const rImg = rctx.createImageData(size, size);

  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n = fbmTile(u, v, 5, 211);
      const detail = fbmTile(u, v, 16, 307);
      const strata = Math.sin((v * 8 + n * 1.4) * Math.PI * 2) * 0.5 + 0.5;
      const h = strata * 0.45 + n * 0.35 + detail * 0.2;

      const idx = y * size + x;
      const i = idx * 4;
      const r = Math.round(135 + h * 58 + (detail - 0.5) * 32);
      const g = Math.round(122 + h * 52 + (detail - 0.5) * 28);
      const b = Math.round(102 + h * 42 + (detail - 0.5) * 24);
      aImg.data[i] = Math.max(60, Math.min(220, r));
      aImg.data[i + 1] = Math.max(55, Math.min(210, g));
      aImg.data[i + 2] = Math.max(48, Math.min(195, b));
      aImg.data[i + 3] = 255;

      const rv = Math.round(195 + (1 - strata) * 45);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;
      height[idx] = h;
    }
  }
  actx.putImageData(aImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  const set: PBRTextureSet = {
    map: makeCanvasTex(albedo, true),
    normalMap: buildNormalFromHeight(height, size, 4.5),
    roughnessMap: makeCanvasTex(rough, false),
  };
  cache.set(key, set);
  return set;
}

/**
 * 5. Non-striped Isotropic Malibu Mountain Rock & Chaparral Micro-Detail (512x512 seamless)
 * Eliminates horizontal zebra banding on distant mountain ranges.
 */
export function getMountainTerrainPBR(): PBRTextureSet {
  const key = "mountain";
  if (cache.has(key)) return cache.get(key)!;
  const size = 512;
  const albedo = document.createElement("canvas");
  albedo.width = size;
  albedo.height = size;
  const actx = albedo.getContext("2d")!;
  const aImg = actx.createImageData(size, size);

  const rough = document.createElement("canvas");
  rough.width = size;
  rough.height = size;
  const rctx = rough.getContext("2d")!;
  const rImg = rctx.createImageData(size, size);

  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Pure isotropic multi-scale fBM — ZERO horizontal sine stripes!
      const n1 = fbmTile(u, v, 4, 419);
      const n2 = fbmTile(u, v, 11, 523);
      const n3 = tileNoise(u, v, 28, 631);
      const speck = hash2(x, y, 733) * 0.12;
      const ridge = 1.0 - Math.abs(n1 * 2.0 - 1.0);
      const h = ridge * 0.35 + n2 * 0.4 + n3 * 0.15 + speck;

      const idx = y * size + x;
      const i = idx * 4;
      // Neutral high-detail luminance multiplier so vertex colors drive biome hues cleanly
      const lum = Math.round(162 + (h - 0.5) * 96);
      const warm = Math.round((n2 - 0.5) * 18);
      aImg.data[i] = Math.max(92, Math.min(245, lum + warm));
      aImg.data[i + 1] = Math.max(92, Math.min(242, lum));
      aImg.data[i + 2] = Math.max(85, Math.min(232, lum - warm));
      aImg.data[i + 3] = 255;

      const rv = Math.round(196 + (1 - ridge) * 48);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;
      height[idx] = h;
    }
  }
  actx.putImageData(aImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  const set: PBRTextureSet = {
    map: makeCanvasTex(albedo, true),
    normalMap: buildNormalFromHeight(height, size, 5.2),
    roughnessMap: makeCanvasTex(rough, false),
  };
  cache.set(key, set);
  return set;
}
