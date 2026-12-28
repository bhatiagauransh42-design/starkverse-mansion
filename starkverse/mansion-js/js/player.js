import * as THREE from "three";

export const SPAWNS = {
  living: { pos: [-1.5, 1.62, 6.5], yaw: 0.45 },
  terrace: { pos: [-9.5, 1.62, -13.5], yaw: 0.15 },
  courtyard: { pos: [21.0, 1.62, 4.0], yaw: -1.1 },
  workshop: { pos: [-2.5, -7.0 + 1.62, 9.2], yaw: 0.0 },
  armor: { pos: [-1.5, -7.0 + 1.62, -5.2], yaw: 0.0 },
  garage: { pos: [4.2, -7.0 + 1.62, 4.0], yaw: -1.55 },
};

const EYE_H = 1.62;
const RADIUS = 0.42;
const WALK_SPEED = 5.4;
const RUN_SPEED = 9.5;
const JUMP_V = 6.8;
const GRAVITY = -19.5;

export function createFPSPlayer(camera, domElement, mansion) {
  const keys = {};
  const state = {
    x: SPAWNS.living.pos[0],
    y: SPAWNS.living.pos[1],
    z: SPAWNS.living.pos[2],
    vy: 0,
    yaw: SPAWNS.living.yaw,
    pitch: 0,
    grounded: true,
    locked: false,
    dragging: false,
    bobPhase: 0,
    currentZone: "living",
    enabled: false,
    paused: false,
  };

  const euler = new THREE.Euler(0, 0, 0, "YXZ");

  function teleport(key) {
    const sp = SPAWNS[key] || SPAWNS.living;
    state.x = sp.pos[0];
    state.y = sp.pos[1];
    state.z = sp.pos[2];
    state.vy = 0;
    state.yaw = sp.yaw;
    state.pitch = 0;
    state.currentZone = key;
    camera.position.set(state.x, state.y, state.z);
    euler.set(0, state.yaw, 0, "YXZ");
    camera.quaternion.setFromEuler(euler);
  }

  function hitsWall(nx, ny, nz) {
    const footY = ny - EYE_H + 0.15;
    const headY = ny + 0.15;
    for (const c of mansion.colliders) {
      if (headY < c.minY || footY > c.maxY) continue;
      if (nx + RADIUS > c.minX && nx - RADIUS < c.maxX && nz + RADIUS > c.minZ && nz - RADIUS < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  function getFloorBelow(x, y, z) {
    let bestY = null;
    const footY = y - EYE_H;
    for (const f of mansion.floors) {
      if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ && f.y <= footY + 0.65) {
        if (bestY === null || f.y > bestY) bestY = f.y;
      }
    }
    return bestY;
  }

  window.addEventListener("keydown", (e) => { keys[e.code] = true; });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });

  domElement.addEventListener("mousedown", (e) => {
    if (!state.enabled || state.paused) return;
    state.dragging = true;
    if (e.button === 0 && document.pointerLockElement !== domElement) {
      domElement.requestPointerLock?.();
    }
  });
  window.addEventListener("mouseup", () => { state.dragging = false; });
  document.addEventListener("pointerlockchange", () => {
    state.locked = document.pointerLockElement === domElement;
  });
  window.addEventListener("mousemove", (e) => {
    if (!state.enabled || state.paused) return;
    if (!state.locked && !state.dragging) return;
    state.yaw -= e.movementX * 0.0022;
    state.pitch = THREE.MathUtils.clamp(state.pitch - e.movementY * 0.002, -1.35, 1.35);
  });

  teleport("living");

  return {
    state,
    teleport,
    update(dt) {
      if (state.enabled && !state.paused) {
        const fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
        const str = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
        const sprint = keys.ShiftLeft || keys.ShiftRight;
        const speed = sprint ? RUN_SPEED : WALK_SPEED;

        const sinY = Math.sin(state.yaw);
        const cosY = Math.cos(state.yaw);
        let vx = -sinY * fwd + cosY * str;
        let vz = -cosY * fwd - sinY * str;
        const len = Math.hypot(vx, vz);
        if (len > 0.01) {
          vx = (vx / len) * speed;
          vz = (vz / len) * speed;
        }

        const nx = state.x + vx * dt;
        const nz = state.z + vz * dt;
        if (!hitsWall(nx, state.y, state.z)) state.x = nx;
        if (!hitsWall(state.x, state.y, nz)) state.z = nz;

        // Jump + Gravity + Exact Floor Clamp (IMPOSSIBLE to fall endlessly!)
        if (keys.Space && state.grounded) {
          state.vy = JUMP_V;
          state.grounded = false;
        }
        state.vy += GRAVITY * dt;
        state.y += state.vy * dt;

        const floorY = getFloorBelow(state.x, state.y, state.z);
        if (floorY !== null && state.y - EYE_H <= floorY) {
          state.y = floorY + EYE_H;
          state.vy = 0;
          state.grounded = true;
        } else if (floorY === null && state.y < -12) {
          teleport(state.currentZone);
        }

        let bob = 0;
        if (state.grounded && len > 0.01) {
          state.bobPhase += dt * (sprint ? 13 : 9);
          bob = Math.sin(state.bobPhase) * (sprint ? 0.045 : 0.025);
        }

        camera.position.set(state.x, state.y + bob, state.z);
        euler.set(state.pitch, state.yaw, 0, "YXZ");
        camera.quaternion.setFromEuler(euler);
      } else {
        camera.position.set(state.x, state.y, state.z);
        euler.set(state.pitch, state.yaw, 0, "YXZ");
        camera.quaternion.setFromEuler(euler);
      }
    },
  };
}
