import * as THREE from "three";

export interface AutoPBRSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

let carbonCache: AutoPBRSet | null = null;
let flakeNormalCache: THREE.CanvasTexture | null = null;
let tireCache: { normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } | null = null;
let rotorCache: THREE.CanvasTexture | null = null;

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * 1. Seamless 2x2 Twill Woven Carbon Fiber PBR (for splitters, diffusers, wings & aero trim)
 */
export function getCarbonFiberPBR(): AutoPBRSet {
  if (carbonCache) return carbonCache;
  const size = 128;
  const cell = 8;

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
    for (let x = 0; x < size; x++) {
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      const lx = (x % cell) / cell;
      const ly = (y % cell) / cell;
      // 2x2 twill diagonal weave pattern
      const twill = ((cx + cy) % 4) < 2;
      const sheen = twill
        ? Math.sin(lx * Math.PI) * 0.85 + 0.15
        : Math.sin(ly * Math.PI) * 0.85 + 0.15;
      const base = twill ? 20 + sheen * 36 : 12 + sheen * 22;

      const idx = y * size + x;
      const i = idx * 4;
      aImg.data[i] = Math.round(base);
      aImg.data[i + 1] = Math.round(base + 1);
      aImg.data[i + 2] = Math.round(base + 4);
      aImg.data[i + 3] = 255;

      const rv = Math.round(twill ? 48 + (1 - sheen) * 44 : 88 + (1 - sheen) * 48);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;

      height[idx] = sheen * (twill ? 1.0 : 0.72);
    }
  }
  actx.putImageData(aImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  const normCanvas = document.createElement("canvas");
  normCanvas.width = size;
  normCanvas.height = size;
  const nctx = normCanvas.getContext("2d")!;
  const nImg = nctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (height[y * size + xp] - height[y * size + xm]) * 2.2;
      const dy = (height[yp * size + x] - height[ym * size + x]) * 2.2;
      const inv = 1.0 / Math.sqrt(dx * dx + dy * dy + 1.0);
      const i = (y * size + x) * 4;
      nImg.data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nImg.data[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      nImg.data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nImg.data[i + 3] = 255;
    }
  }
  nctx.putImageData(nImg, 0, 0);

  const prep = (c: HTMLCanvasElement, isColor: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(14, 14);
    t.anisotropy = 8;
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };

  carbonCache = {
    map: prep(albedo, true),
    normalMap: prep(normCanvas, false),
    roughnessMap: prep(rough, false),
  };
  return carbonCache;
}

/**
 * 2. Metallic Flake Micro-Normal Map (gives real Forza-style shimmering pearl/metallic paint depth!)
 */
export function getMetallicFlakeNormal(): THREE.CanvasTexture {
  if (flakeNormalCache) return flakeNormalCache;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Subtle random micro-flake tilt around pure +Z normal
      const r1 = (hash2(x * 1.13, y * 1.71) - 0.5) * 0.24;
      const r2 = (hash2(x * 2.31 + 17, y * 0.97 + 31) - 0.5) * 0.24;
      const inv = 1.0 / Math.sqrt(r1 * r1 + r2 * r2 + 1.0);
      const i = (y * size + x) * 4;
      d[i] = Math.round((r1 * inv * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((r2 * inv * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  flakeNormalCache = tex;
  return tex;
}

/**
 * 3. Performance Tire Tread Normal + Roughness Map (Michelin Pilot Sport Cup-inspired grooves)
 */
export function getTireTreadPBR(): { normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  if (tireCache) return tireCache;
  const size = 256;
  const height = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // 4 circumferential rain grooves + angled shoulder sipes
      const g1 = Math.abs(v - 0.24) < 0.025 ? 0 : 1;
      const g2 = Math.abs(v - 0.42) < 0.022 ? 0 : 1;
      const g3 = Math.abs(v - 0.58) < 0.022 ? 0 : 1;
      const g4 = Math.abs(v - 0.76) < 0.025 ? 0 : 1;
      const sipe = Math.sin((u * 26.0 + Math.abs(v - 0.5) * 6.0) * Math.PI * 2) > -0.78 ? 1 : 0.25;
      const grain = hash2(x, y) * 0.08;
      height[y * size + x] = g1 * g2 * g3 * g4 * sipe * 0.92 + grain;
    }
  }

  const nCanvas = document.createElement("canvas");
  nCanvas.width = size;
  nCanvas.height = size;
  const nctx = nCanvas.getContext("2d")!;
  const nImg = nctx.createImageData(size, size);

  const rCanvas = document.createElement("canvas");
  rCanvas.width = size;
  rCanvas.height = size;
  const rctx = rCanvas.getContext("2d")!;
  const rImg = rctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (height[y * size + xp] - height[y * size + xm]) * 3.8;
      const dy = (height[yp * size + x] - height[ym * size + x]) * 3.8;
      const inv = 1.0 / Math.sqrt(dx * dx + dy * dy + 1.0);
      const i = (y * size + x) * 4;
      nImg.data[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nImg.data[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      nImg.data[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      nImg.data[i + 3] = 255;

      const rv = Math.round(height[y * size + x] < 0.35 ? 240 : 198);
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;
    }
  }
  nctx.putImageData(nImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  const prep = (c: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 1);
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };

  tireCache = { normalMap: prep(nCanvas), roughnessMap: prep(rCanvas) };
  return tireCache;
}

/**
 * 4. Cross-Drilled Carbon-Ceramic Brake Rotor Disc Texture
 */
export function getBrakeRotorTexture(): THREE.CanvasTexture {
  if (rotorCache) return rotorCache;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 124);
  grad.addColorStop(0.0, "#1c2026");
  grad.addColorStop(0.45, "#2b3038");
  grad.addColorStop(0.48, "#6a717c");
  grad.addColorStop(0.92, "#7e8692");
  grad.addColorStop(1.0, "#3b4048");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Concentric brushed lathe grooves
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  for (let r = 64; r < 118; r += 3) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cross-drilled ventilation holes
  ctx.fillStyle = "#101318";
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      const rr = 72 + k * 16;
      const hx = cx + Math.cos(a + k * 0.08) * rr;
      const hy = cy + Math.sin(a + k * 0.08) * rr;
      ctx.beginPath();
      ctx.arc(hx, hy, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  rotorCache = tex;
  return tex;
}
