"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  CapsuleCollider,
  RigidBody,
  type RapierRigidBody,
  useRapier,
} from "@react-three/rapier";
import * as THREE from "three";
import {
  type CameraPreset,
  mobileInputRef,
  playerPosRef,
  useMansionStore,
} from "@/stores/useMansionStore";

/**
 * Verified First-Person spawn coordinates (capsule center = floor Y + 1.15m)
 * Raycast-validated against mansion_collision.glb.
 */
export const PLAYER_SPAWNS: Record<
  CameraPreset,
  { pos: [number, number, number]; yaw: number }
> = {
  living: { pos: [-3.0, 34.05, -6.0], yaw: -2.4 },
  terrace: { pos: [12.0, 34.05, -38.0], yaw: 0.0 },
  driveway: { pos: [22.0, 34.35, 8.0], yaw: 1.85 },
  statue: { pos: [12.5, 34.32, 26.0], yaw: 1.55 },
  tennis: { pos: [32.0, 34.82, 64.0], yaw: 0.0 },
  trophy: { pos: [8.0, 38.68, -0.5], yaw: -2.3 },
  hall_of_armor: { pos: [-3.8, 26.32, -6.4], yaw: -1.31 },
  suit_hub: { pos: [-7.5, 22.38, -8.5], yaw: -1.0 },
  vision_lab: { pos: [9.4, 22.38, -3.2], yaw: -0.26 },
  jarvis_lounge: { pos: [-18.5, 36.45, 38.0], yaw: -0.8 },
};

const WALK_SPEED = 4.6;
const RUN_SPEED = 8.4;
const JUMP_SPEED = 6.6;
const CAPSULE_HALF_H = 0.52;
const CAPSULE_RADIUS = 0.34;
const EYE_OFFSET_Y = 0.72; // ~1.58m eye height above feet

export function PlayerController({ active = true }: { active?: boolean }) {
  const bodyRef = useRef<RapierRigidBody>(null);
  const { world, rapier } = useRapier();
  const { camera, gl } = useThree();

  const entered = useMansionStore((s) => s.entered);
  const cameraPreset = useMansionStore((s) => s.cameraPreset);
  const cameraNonce = useMansionStore((s) => s.cameraNonce);
  const setPointerLocked = useMansionStore((s) => s.setPointerLocked);
  const toggleFlashlight = useMansionStore((s) => s.toggleFlashlight);
  const setLocationLabel = useMansionStore((s) => s.setLocationLabel);
  const flashlightOn = useMansionStore((s) => s.flashlightOn);
  const lightRef = useRef<THREE.PointLight>(null);
  const locTimer = useRef(0);

  const keys = useRef<Record<string, boolean>>({});
  const yaw = useRef(PLAYER_SPAWNS.living.yaw);
  const pitch = useRef(0.0);
  const isDragging = useRef(false);
  const bobPhase = useRef(0);
  const jumpCooldown = useRef(0);
  const euler = useRef(new THREE.Euler(0, 0, 0, "YXZ"));

  // Teleport player on room preset selection
  useEffect(() => {
    if (!bodyRef.current) return;
    const sp = PLAYER_SPAWNS[cameraPreset] ?? PLAYER_SPAWNS.living;
    bodyRef.current.setTranslation({ x: sp.pos[0], y: sp.pos[1], z: sp.pos[2] }, true);
    bodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
    yaw.current = sp.yaw;
    pitch.current = 0;
    playerPosRef.x = sp.pos[0];
    playerPosRef.y = sp.pos[1];
    playerPosRef.z = sp.pos[2];
    camera.position.set(sp.pos[0], sp.pos[1] + EYE_OFFSET_Y, sp.pos[2]);
    euler.current.set(0, sp.yaw, 0, "YXZ");
    camera.quaternion.setFromEuler(euler.current);
  }, [cameraPreset, cameraNonce, camera]);

  // Pure FPS input: Pointer Lock mouse look + click-drag fallback
  useEffect(() => {
    const dom = gl.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      keys.current[e.code] = true;
      if (e.code === "KeyF" && !e.repeat) {
        toggleFlashlight();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };
    const onMouseDown = (e: MouseEvent) => {
      if (!useMansionStore.getState().entered || useMansionStore.getState().settingsOpen) return;
      isDragging.current = true;
      if (e.button === 0 && document.pointerLockElement !== dom) {
        dom.requestPointerLock?.();
      }
    };
    const onMouseUp = () => {
      isDragging.current = false;
    };
    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === dom);
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!useMansionStore.getState().entered || useMansionStore.getState().settingsOpen) return;
      const locked = document.pointerLockElement === dom;
      if (!locked && !isDragging.current) return;
      yaw.current -= e.movementX * 0.0022;
      pitch.current = THREE.MathUtils.clamp(
        pitch.current - e.movementY * 0.002,
        -1.35,
        1.35
      );
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    dom.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("mousemove", onMouseMove);
    document.addEventListener("pointerlockchange", onPointerLockChange);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      dom.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("pointerlockchange", onPointerLockChange);
    };
  }, [gl, setPointerLocked]);

  useFrame((_, delta) => {
    const body = bodyRef.current;
    if (!body) return;

    const dt = Math.min(delta, 0.05);
    jumpCooldown.current = Math.max(0, jumpCooldown.current - dt);

    const pos = body.translation();
    const vel = body.linvel();

    // Update shared mutable ref (ZERO React re-renders!)
    playerPosRef.x = pos.x;
    playerPosRef.y = pos.y;
    playerPosRef.z = pos.z;

    // Hold player suspended until the explicit Rapier TrimeshCollider is registered
    if (!active) {
      body.setGravityScale(0.0, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      camera.position.set(pos.x, pos.y + EYE_OFFSET_Y, pos.z);
      euler.current.set(pitch.current, yaw.current, 0, "YXZ");
      camera.quaternion.setFromEuler(euler.current);
      return;
    }

    // Cliff ocean safety respawn — snaps back to the last selected room preset
    if (pos.y < 1.2) {
      const sp = PLAYER_SPAWNS[useMansionStore.getState().cameraPreset] ?? PLAYER_SPAWNS.living;
      body.setTranslation({ x: sp.pos[0], y: sp.pos[1], z: sp.pos[2] }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      return;
    }

    // Ground detection raycast
    const groundRay = new rapier.Ray(
      { x: pos.x, y: pos.y, z: pos.z },
      { x: 0, y: -1, z: 0 }
    );
    const groundHit = world.castRay(
      groundRay,
      CAPSULE_HALF_H + CAPSULE_RADIUS + 0.18,
      true,
      undefined,
      undefined,
      undefined,
      body
    );
    const isGrounded = groundHit !== null;

    // Seamless Android touch-look delta consumption
    if (mobileInputRef.lookX !== 0 || mobileInputRef.lookY !== 0) {
      yaw.current -= mobileInputRef.lookX * 0.0042;
      pitch.current = THREE.MathUtils.clamp(
        pitch.current - mobileInputRef.lookY * 0.0038,
        -1.35,
        1.35
      );
      mobileInputRef.lookX = 0;
      mobileInputRef.lookY = 0;
    }

    // Unified PC keyboard + Android virtual joystick movement
    const k = keys.current;
    const settingsOpen = useMansionStore.getState().settingsOpen;
    let fwd = 0;
    let str = 0;
    if (entered && !settingsOpen) {
      fwd = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + mobileInputRef.fwd;
      str = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + mobileInputRef.str;
      fwd = THREE.MathUtils.clamp(fwd, -1, 1);
      str = THREE.MathUtils.clamp(str, -1, 1);
    }

    const sinY = Math.sin(yaw.current);
    const cosY = Math.cos(yaw.current);
    let moveX = -sinY * fwd + cosY * str;
    let moveZ = -cosY * fwd - sinY * str;
    const moveLen = Math.hypot(moveX, moveZ);
    const sprinting = Boolean(k.ShiftLeft || k.ShiftRight || mobileInputRef.sprint);
    const targetSpeed = moveLen > 0.01 ? (sprinting ? RUN_SPEED : WALK_SPEED) : 0;

    if (moveLen > 0.01) {
      moveX = (moveX / moveLen) * targetSpeed;
      moveZ = (moveZ / moveLen) * targetSpeed;
    }

    // Anti-wall-phasing horizontal raycast sweep on X and Z separately (blocks tunneling into thin walls!)
    const STOP_DIST = CAPSULE_RADIUS + 0.22;
    const checkWallAxis = (dx: number, dz: number): boolean => {
      if (Math.abs(dx) < 0.01 && Math.abs(dz) < 0.01) return false;
      const len = Math.hypot(dx, dz);
      const nx = dx / len;
      const nz = dz / len;
      for (const yOff of [-0.12, 0.38]) {
        const wRay = new rapier.Ray(
          { x: pos.x, y: pos.y + yOff, z: pos.z },
          { x: nx, y: 0, z: nz }
        );
        const wHit = world.castRay(wRay, STOP_DIST, true, undefined, undefined, undefined, body);
        if (wHit !== null) return true;
      }
      return false;
    };

    const blend = 1 - Math.exp(-dt * (isGrounded ? 18 : 6));
    let nextVx = THREE.MathUtils.lerp(vel.x, moveX, blend);
    let nextVz = THREE.MathUtils.lerp(vel.z, moveZ, blend);
    if (Math.abs(nextVx) > 0.05 && checkWallAxis(nextVx, 0)) nextVx = 0;
    if (Math.abs(nextVz) > 0.05 && checkWallAxis(0, nextVz)) nextVz = 0;
    let nextVy = vel.y;

    // Idle slope lock (no stair sliding)
    if (isGrounded && moveLen < 0.01 && jumpCooldown.current <= 0 && Math.abs(vel.y) < 1.5) {
      body.setGravityScale(0.0, true);
      nextVy = 0;
    } else {
      body.setGravityScale(1.0, true);
    }

    // Stair step-up assist
    if (isGrounded && moveLen > 0.01) {
      const dirX = moveX / targetSpeed;
      const dirZ = moveZ / targetSpeed;
      const shinRay = new rapier.Ray(
        { x: pos.x, y: pos.y - 0.58, z: pos.z },
        { x: dirX, y: 0, z: dirZ }
      );
      const kneeRay = new rapier.Ray(
        { x: pos.x, y: pos.y - 0.08, z: pos.z },
        { x: dirX, y: 0, z: dirZ }
      );
      const shinHit = world.castRay(shinRay, CAPSULE_RADIUS + 0.16, true, undefined, undefined, undefined, body);
      const kneeHit = world.castRay(kneeRay, CAPSULE_RADIUS + 0.2, true, undefined, undefined, undefined, body);
      if (shinHit !== null && kneeHit === null && nextVy < 2.4) {
        nextVy = 2.6;
      }
    }

    // Jump (PC Space or Android Jump button)
    const wantJump = Boolean(k.Space || mobileInputRef.jumpRequested);
    mobileInputRef.jumpRequested = false;
    if (entered && !settingsOpen && wantJump && isGrounded && jumpCooldown.current <= 0) {
      body.setGravityScale(1.0, true);
      nextVy = JUMP_SPEED;
      jumpCooldown.current = 0.28;
    }

    body.setLinvel({ x: nextVx, y: nextVy, z: nextVz }, true);

    // Subtle FPS head-bob
    const horizSpeed = Math.hypot(nextVx, nextVz);
    let bobY = 0;
    if (isGrounded && horizSpeed > 0.4) {
      bobPhase.current += dt * (sprinting ? 13.5 : 9.2);
      bobY = Math.sin(bobPhase.current) * (sprinting ? 0.042 : 0.025);
    }

    // Direct FPS eye placement
    camera.position.set(pos.x, pos.y + EYE_OFFSET_Y + bobY, pos.z);
    euler.current.set(pitch.current, yaw.current, 0, "YXZ");
    camera.quaternion.setFromEuler(euler.current);

    // Cycle 4: Suit-visor tactical lamp follows player eye cleanly
    if (lightRef.current) {
      lightRef.current.position.set(pos.x, pos.y + EYE_OFFSET_Y, pos.z);
    }

    // 4 Hz throttled live room name indicator (zero frame spam)
    locTimer.current += dt;
    if (locTimer.current >= 0.25) {
      locTimer.current = 0;
      let nextLoc = "MALIBU ESTATE";
      if (pos.y < 23.8) nextLoc = pos.x > 2.0 ? "VISION MEDICAL LAB" : "SUIT HUB MK42";
      else if (pos.y < 30.2) nextLoc = pos.x < -7.5 ? "VISION & SERVER LAB" : "HALL OF ARMOR";
      else if (pos.y > 37.0) nextLoc = "TROPHY & MASTER SUITE";
      else if (pos.z > 48) nextLoc = "TENNIS COURT";
      else if (pos.z > 30 && pos.x < -8) nextLoc = "J.A.R.V.I.S. LOUNGE";
      else if (pos.z > 16) nextLoc = "STATUE PLAZA";
      else if (pos.z < -28) nextLoc = "INFINITY POOL TERRACE";
      else if (pos.x > 16) nextLoc = "COURTYARD";
      else nextLoc = "LIVING ROTUNDA";
      if (useMansionStore.getState().locationLabel !== nextLoc) {
        setLocationLabel(nextLoc);
      }
    }
  });

  const initialSpawn = PLAYER_SPAWNS.living.pos;

  return (
    <>
      <pointLight
        ref={lightRef}
        color="#e6f6ff"
        intensity={flashlightOn ? 18 : 0}
        distance={14}
        decay={2}
      />
      <RigidBody
        ref={bodyRef}
        type="dynamic"
        position={initialSpawn}
        colliders={false}
        enabledRotations={[false, false, false]}
        ccd
        canSleep={false}
      >
        <CapsuleCollider args={[CAPSULE_HALF_H, CAPSULE_RADIUS]} friction={0} restitution={0} />
      </RigidBody>
    </>
  );
}
