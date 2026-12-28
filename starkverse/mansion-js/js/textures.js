import * as THREE from "three";

function hash2(x, y, seed) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function tileNoise(u, v, freq, seed) {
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

function fbm(u, v, baseFreq, seed, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    val += amp * tileNoise(u, v, freq, seed + i * 17);
    freq *= 2;
    amp *= 0.5;
  }
  return val;
}

function makeTex(canvas, isColor = true, repeat = 1, aniso = 8) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = aniso;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function heightToNormal(height, size, strength, repeat = 1, aniso = 8) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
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
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * size + x) * 4;
      d[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return makeTex(canvas, false, repeat, aniso);
}

function makeSet(size, repeat, aniso, gen) {
  const albedo = document.createElement("canvas");
  const rough = document.createElement("canvas");
  albedo.width = rough.width = size;
  albedo.height = rough.height = size;
  const actx = albedo.getContext("2d");
  const rctx = rough.getContext("2d");
  const aImg = actx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);
  const height = new Float32Array(size * size);

  let nStrength = 2.4;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const res = gen(u, v, x, y);
      const idx = y * size + x;
      const i = idx * 4;
      aImg.data[i] = res.r;
      aImg.data[i + 1] = res.g;
      aImg.data[i + 2] = res.b;
      aImg.data[i + 3] = 255;
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = res.rough;
      rImg.data[i + 3] = 255;
      height[idx] = res.h;
      if (res.ns) nStrength = res.ns;
    }
  }
  actx.putImageData(aImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  return {
    map: makeTex(albedo, true, repeat, aniso),
    normalMap: heightToNormal(height, size, nStrength, repeat, aniso),
    roughnessMap: makeTex(rough, false, repeat, aniso),
  };
}

export function createTextureLibrary(aniso = 8) {
  const marble = makeSet(512, 4, aniso, (u, v) => {
    const n = fbm(u, v, 4, 11);
    const vein = Math.pow(Math.abs(Math.sin((u * 2 + v * 1.4 + n * 2.1) * Math.PI * 2)), 0.35);
    const grout = Math.min((u * 2) % 1, 1 - ((u * 2) % 1)) < 0.007 || Math.min((v * 2) % 1, 1 - ((v * 2) % 1)) < 0.007;
    if (grout) return { r: 122, g: 118, b: 112, rough: 215, h: 0.15, ns: 2.6 };
    const t = 204 + (vein - 0.5) * 44 + (n - 0.5) * 24;
    return {
      r: Math.max(95, Math.min(244, Math.round(t + 6))),
      g: Math.max(92, Math.min(240, Math.round(t + 2))),
      b: Math.max(88, Math.min(234, Math.round(t - 5))),
      rough: Math.round(32 + (1 - vein) * 34 + n * 16),
      h: 0.85 + vein * 0.1,
      ns: 2.4,
    };
  });

  const concrete = makeSet(512, 3, aniso, (u, v, x, y) => {
    const n = fbm(u, v, 6, 37);
    const gr = hash2(x, y, 91) * 0.12;
    const seam = Math.min((v * 2) % 1, 1 - ((v * 2) % 1)) < 0.006 || Math.min((u * 2) % 1, 1 - ((u * 2) % 1)) < 0.005;
    const t = seam ? 156 : Math.round(212 + (n - 0.5) * 34 + (gr - 0.06) * 42);
    return {
      r: Math.max(115, Math.min(242, t + 2)),
      g: Math.max(114, Math.min(240, t)),
      b: Math.max(110, Math.min(236, t - 4)),
      rough: seam ? 235 : Math.round(160 + n * 48),
      h: seam ? 0.25 : 0.72 + n * 0.18 + gr,
      ns: 2.8,
    };
  });

  const bunkerConcrete = makeSet(512, 3, aniso, (u, v, x, y) => {
    const n = fbm(u, v, 5, 61);
    const gr = hash2(x, y, 47) * 0.14;
    const seam = Math.min((u * 2) % 1, 1 - ((u * 2) % 1)) < 0.008 || Math.min((v * 2) % 1, 1 - ((v * 2) % 1)) < 0.008;
    const t = seam ? 48 : Math.round(88 + (n - 0.5) * 28 + (gr - 0.07) * 24);
    return { r: t, g: t + 3, b: t + 7, rough: seam ? 240 : Math.round(140 + n * 55), h: seam ? 0.15 : 0.75 + n * 0.18, ns: 3.2 };
  });

  const darkFloor = makeSet(512, 6, aniso, (u, v) => {
    const n = fbm(u, v, 4, 83);
    const seam = Math.min((u * 2) % 1, 1 - ((u * 2) % 1)) < 0.009 || Math.min((v * 2) % 1, 1 - ((v * 2) % 1)) < 0.009;
    const t = seam ? 16 : Math.round(30 + n * 18);
    return { r: t, g: t + 3, b: t + 8, rough: seam ? 185 : Math.round(28 + n * 24), h: seam ? 0.2 : 0.9, ns: 2.4 };
  });

  const walnut = makeSet(512, 2, aniso, (u, v) => {
    const n = fbm(u, v, 6, 109);
    const grain = Math.sin((v * 26 + n * 5.0) * Math.PI * 2) * 0.5 + 0.5;
    const plank = Math.min((v * 4) % 1, 1 - ((v * 4) % 1)) < 0.014;
    if (plank) return { r: 42, g: 26, b: 16, rough: 220, h: 0.2, ns: 2.6 };
    return {
      r: Math.round(82 + grain * 42 + n * 16),
      g: Math.round(52 + grain * 26 + n * 12),
      b: Math.round(30 + grain * 15 + n * 8),
      rough: Math.round(92 + (1 - grain) * 48),
      h: 0.75 + grain * 0.18,
      ns: 2.0,
    };
  });

  const brushedMetal = makeSet(256, 2, aniso, (u, v, x, y) => {
    const s = hash2(0, y, 123);
    const f = hash2(x * 0.2, y, 77) * 0.25;
    const h = s * 0.65 + f;
    const t = Math.round(108 + h * 48);
    return { r: t, g: t + 4, b: t + 10, rough: Math.round(48 + (1 - h) * 45), h, ns: 1.6 };
  });

  const cliff = makeSet(512, 12, aniso, (u, v) => {
    const n = fbm(u, v, 5, 211);
    const det = fbm(u, v, 14, 307);
    const strata = Math.sin((v * 9 + n * 1.5) * Math.PI * 2) * 0.5 + 0.5;
    const h = strata * 0.45 + n * 0.35 + det * 0.2;
    return {
      r: Math.round(122 + h * 58 + (det - 0.5) * 28),
      g: Math.round(108 + h * 50 + (det - 0.5) * 24),
      b: Math.round(90 + h * 38 + (det - 0.5) * 20),
      rough: Math.round(192 + (1 - strata) * 42),
      h,
      ns: 5.0,
    };
  });

  const travertineDeck = makeSet(512, 6, aniso, (u, v) => {
    const n = fbm(u, v, 6, 401);
    const seam = Math.min((u * 3) % 1, 1 - ((u * 3) % 1)) < 0.009 || Math.min((v * 3) % 1, 1 - ((v * 3) % 1)) < 0.009;
    if (seam) return { r: 152, g: 142, b: 126, rough: 220, h: 0.2, ns: 2.8 };
    const t = Math.round(202 + (n - 0.5) * 32);
    return { r: t + 8, g: t + 2, b: t - 10, rough: Math.round(135 + n * 42), h: 0.8 + n * 0.15, ns: 2.2 };
  });

  // Glowing cyan hexagonal armor-bay backlight texture
  const hexCanvas = document.createElement("canvas");
  hexCanvas.width = 256;
  hexCanvas.height = 512;
  const hctx = hexCanvas.getContext("2d");
  const grad = hctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#1098b8");
  grad.addColorStop(0.5, "#78f0ff");
  grad.addColorStop(1, "#0d7d99");
  hctx.fillStyle = grad;
  hctx.fillRect(0, 0, 256, 512);
  hctx.strokeStyle = "rgba(255,255,255,0.45)";
  hctx.lineWidth = 2;
  const r = 18;
  for (let row = 0; row < 20; row++) {
    for (let col = 0; col < 10; col++) {
      const cx = col * r * 1.73 + (row % 2 ? r * 0.86 : 0);
      const cy = row * r * 1.5;
      hctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k + Math.PI / 6;
        const px = cx + Math.cos(a) * (r - 2);
        const py = cy + Math.sin(a) * (r - 2);
        k === 0 ? hctx.moveTo(px, py) : hctx.lineTo(px, py);
      }
      hctx.closePath();
      hctx.stroke();
    }
  }
  const hexTex = makeTex(hexCanvas, true, 1, aniso);

  // Subtle holographic JARVIS table screen
  const jCanvas = document.createElement("canvas");
  jCanvas.width = 512;
  jCanvas.height = 256;
  const jctx = jCanvas.getContext("2d");
  jctx.fillStyle = "#041622";
  jctx.fillRect(0, 0, 512, 256);
  jctx.strokeStyle = "#00c8e8";
  jctx.lineWidth = 2;
  jctx.beginPath();
  jctx.arc(128, 128, 86, 0, Math.PI * 2);
  jctx.stroke();
  jctx.beginPath();
  jctx.arc(128, 128, 60, 0.4, Math.PI * 1.7);
  jctx.stroke();
  jctx.strokeStyle = "rgba(66,169,255,0.7)";
  jctx.strokeRect(250, 30, 232, 90);
  jctx.strokeRect(250, 140, 232, 86);
  jctx.fillStyle = "#00c8e8";
  jctx.font = "bold 18px Consolas, monospace";
  jctx.fillText("J.A.R.V.I.S. // MK XLII", 264, 62);
  jctx.font = "13px Consolas, monospace";
  jctx.fillStyle = "#a8ecff";
  jctx.fillText("RT CORE: 3.0 GJ/s NOMINAL", 264, 88);
  jctx.fillText("PERIMETER: MALIBU SECURE", 264, 174);
  jctx.fillText("SUIT BAYS: 4/4 ONLINE", 264, 200);
  const jarvisScreen = makeTex(jCanvas, true, 1, aniso);

  return {
    marble,
    concrete,
    bunkerConcrete,
    darkFloor,
    walnut,
    brushedMetal,
    cliff,
    travertineDeck,
    hexTex,
    jarvisScreen,
  };
}
