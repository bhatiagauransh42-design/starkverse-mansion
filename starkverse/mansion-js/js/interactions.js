import * as THREE from "three";

export function createAudio() {
  let muted = false;
  let current = null;
  return {
    isMuted: () => muted,
    toggle() {
      muted = !muted;
      if (muted && current) {
        current.pause();
        current = null;
      }
      return muted;
    },
    play(clip, vol = 0.55) {
      if (muted) return;
      try {
        if (current) { current.pause(); current.currentTime = 0; }
        current = new Audio(`./audio/${clip}`);
        current.volume = vol;
        current.play().catch(() => {});
      } catch {}
    },
  };
}

export function createInteractionController(camera, mansion, player, audio, ui) {
  let focused = null;
  const dir = new THREE.Vector3();
  const toT = new THREE.Vector3();

  function trigger(item) {
    if (!item) return;
    if (item.category === "door") {
      item.onActivate();
      audio.play("peryourreq.wav");
      ui.flashBanner("DOOR ACCESS // CYCLE COMPLETE");
    } else if (item.category === "dossier") {
      if (document.pointerLockElement) document.exitPointerLock?.();
      player.state.paused = true;
      audio.play(item.data.audio || "accessing.wav");
      ui.showDossier(item.data);
    } else if (item.category === "jarvis") {
      if (document.pointerLockElement) document.exitPointerLock?.();
      player.state.paused = true;
      audio.play("welcomehome.wav");
      ui.showJarvis(true);
    } else if (item.category === "goto") {
      audio.play("accessing.wav");
      player.teleport(item.target);
      ui.setActiveGoto(item.target);
      ui.flashBanner(`VERTICAL TRANSIT // ${item.target.toUpperCase()}`);
    }
  }

  window.addEventListener("keydown", (e) => {
    if (e.code === "Escape") {
      ui.closeModals();
      player.state.paused = false;
    } else if (e.code === "KeyE" && player.state.enabled && !player.state.paused && focused) {
      trigger(focused);
    }
  });

  ui.onPromptClick(() => {
    if (focused) trigger(focused);
  });

  return {
    update(dt) {
      // Animate doors smoothly
      for (const d of mansion.doors) {
        const goal = d.isOpen ? 1 : 0;
        if (Math.abs(d.progress - goal) > 0.001) {
          d.progress = THREE.MathUtils.lerp(d.progress, goal, 1 - Math.exp(-dt * 7));
          d.mesh.position.lerpVectors(d.closedPos, d.openPos, d.progress);
        }
      }

      if (!player.state.enabled || player.state.paused) {
        ui.setPrompt(null);
        return;
      }

      camera.getWorldDirection(dir);
      let best = null;
      let bestScore = Infinity;

      for (const it of mansion.interactables) {
        const dist = camera.position.distanceTo(it.pos);
        if (dist > it.radius) continue;
        toT.subVectors(it.pos, camera.position).normalize();
        const dot = dir.dot(toT);
        if (dot < 0.45 && dist > 1.8) continue;
        const score = dist + (1 - dot) * 4;
        if (score < bestScore) {
          bestScore = score;
          best = it;
        }
      }

      focused = best;
      ui.setPrompt(focused ? focused.label() : null);
    },
  };
}
