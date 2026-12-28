import * as THREE from "three";
import { createTextureLibrary } from "./textures.js";
import { createMaterials } from "./materials.js";
import { createEnvironment } from "./environment.js";
import { buildStarkMansion } from "./architecture.js";
import { createFPSPlayer } from "./player.js";
import { createAudio, createInteractionController } from "./interactions.js";

const canvas = document.getElementById("scene-canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.12, 2200);

const tex = createTextureLibrary(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
const mats = createMaterials(tex);
const env = createEnvironment(scene, renderer, mats);
const mansion = buildStarkMansion(scene, mats);
const player = createFPSPlayer(camera, canvas, mansion);
const audio = createAudio();

let hubRotating = true;
let workshopBoost = false;
let bannerTimer = null;

// UI bindings
const elEntry = document.getElementById("entry-screen");
const elHud = document.getElementById("hud");
const elReticle = document.getElementById("reticle");
const elHint = document.getElementById("control-hint");
const elBanner = document.getElementById("banner");
const elPrompt = document.getElementById("prompt");
const elPromptText = document.getElementById("prompt-text");
const elDossier = document.getElementById("dossier-modal");
const elJarvis = document.getElementById("jarvis-modal");
const elFps = document.getElementById("stat-fps");
const elCalls = document.getElementById("stat-calls");
const elTris = document.getElementById("stat-tris");

const ui = {
  flashBanner(msg) {
    elBanner.textContent = msg;
    elBanner.classList.remove("hidden");
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => elBanner.classList.add("hidden"), 2600);
  },
  setPrompt(text) {
    if (!text) elPrompt.classList.add("hidden");
    else {
      elPromptText.textContent = text;
      elPrompt.classList.remove("hidden");
    }
  },
  onPromptClick(fn) { elPrompt.onclick = fn; },
  showDossier(d) {
    document.getElementById("dossier-sub").textContent = d.sub.toUpperCase();
    document.getElementById("dossier-title").textContent = d.title;
    document.getElementById("dossier-desc").textContent = d.desc;
    const grid = document.getElementById("dossier-specs");
    grid.innerHTML = d.specs.map(([k, v]) => `<div class="spec-box"><small>${k}</small><span>${v}</span></div>`).join("");
    elDossier.classList.remove("hidden");
  },
  showJarvis(open) {
    elJarvis.classList.toggle("hidden", !open);
  },
  closeModals() {
    elDossier.classList.add("hidden");
    elJarvis.classList.add("hidden");
  },
  setActiveGoto(key) {
    document.querySelectorAll("[data-goto]").forEach((b) => b.classList.toggle("active", b.dataset.goto === key));
  },
};

const interactions = createInteractionController(camera, mansion, player, audio, ui);

document.getElementById("btn-enter").onclick = () => {
  elEntry.classList.add("hidden");
  elHud.classList.remove("hidden");
  elReticle.classList.remove("hidden");
  player.state.enabled = true;
  audio.play("welcomehome.wav");
  ui.flashBanner("J.A.R.V.I.S. // WELCOME HOME, SIR");
};

document.getElementById("dossier-close").onclick = document.getElementById("dossier-resume").onclick = () => {
  ui.closeModals();
  player.state.paused = false;
};
document.getElementById("jarvis-close").onclick = document.getElementById("jarvis-resume").onclick = () => {
  ui.closeModals();
  player.state.paused = false;
};
document.getElementById("btn-jarvis").onclick = () => {
  if (document.pointerLockElement) document.exitPointerLock?.();
  player.state.paused = true;
  audio.play("welcomehome.wav");
  ui.showJarvis(true);
};
document.getElementById("btn-voice").onclick = (e) => {
  const m = audio.toggle();
  e.target.textContent = m ? "VOICE: OFF" : "VOICE: ON";
};

document.getElementById("j-open-doors").onclick = () => {
  mansion.doors.forEach((d) => { d.isOpen = true; });
  audio.play("peryourreq.wav");
  ui.flashBanner("ALL MANSION DOORS OPEN");
};
document.getElementById("j-lock-doors").onclick = () => {
  mansion.doors.forEach((d) => { d.isOpen = false; });
  audio.play("securityseq.wav");
  ui.flashBanner("LOCKDOWN // ALL DOORS SEALED");
};
document.getElementById("j-lights").onclick = () => {
  workshopBoost = !workshopBoost;
  document.getElementById("j-lights-label").textContent = `Workshop Boost: ${workshopBoost ? "ON" : "OFF"}`;
  mansion.interiorLights.forEach((l) => { l.intensity = workshopBoost ? 65 : 34; });
  audio.play("peryourreq.wav");
};
document.getElementById("j-hub").onclick = () => {
  hubRotating = !hubRotating;
  document.getElementById("j-hub-label").textContent = `Rotary Motor: ${hubRotating ? "ON" : "OFF"}`;
  audio.play("excellent.wav");
};

document.querySelectorAll("[data-goto]").forEach((btn) => {
  btn.onclick = () => {
    player.teleport(btn.dataset.goto);
    ui.setActiveGoto(btn.dataset.goto);
  };
});

document.querySelectorAll("[data-time]").forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll("[data-time]").forEach((b) => b.classList.toggle("active", b === btn));
    env.applyTime(btn.dataset.time);
  };
});

document.querySelectorAll("[data-gfx]").forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll("[data-gfx]").forEach((b) => b.classList.toggle("active", b === btn));
    const g = btn.dataset.gfx;
    if (g === "LOW") {
      renderer.setPixelRatio(0.85);
      renderer.shadowMap.enabled = false;
    } else if (g === "HIGH") {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.needsUpdate = true;
    } else {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.0));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.needsUpdate = true;
    }
  };
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Trigger initial static shadow bake
renderer.shadowMap.needsUpdate = true;

let lastTime = performance.now();
let fpsAcc = 0;
let fpsFrames = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  env.update(dt);
  player.update(dt);
  interactions.update(dt);

  if (hubRotating) mansion.hubGroup.rotation.y += dt * 0.32;
  mansion.sculpture.rotation.y += dt * 0.14;
  mansion.holo.rotation.y = Math.sin(now * 0.0007) * 0.08;

  elHint.textContent = player.state.locked
    ? "WASD Move • Shift Run • Space Jump • E Interact • ESC Unlock Mouse"
    : "Click viewport to lock mouse • WASD Move • Shift Run • E Interact";

  renderer.render(scene, camera);

  fpsAcc += dt;
  fpsFrames += 1;
  if (fpsAcc >= 0.5) {
    const fps = Math.round(fpsFrames / fpsAcc);
    elFps.textContent = fps;
    elFps.className = fps >= 50 ? "ok" : "warn";
    elCalls.textContent = renderer.info.render.calls;
    elTris.textContent = `${Math.round(renderer.info.render.triangles / 1000)}k`;
    fpsAcc = 0;
    fpsFrames = 0;
  }
}
requestAnimationFrame(animate);
