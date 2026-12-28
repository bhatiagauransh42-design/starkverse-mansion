"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  type CatalogEntry,
  INTERACTION_CATALOG,
  type InteractionCategory,
  describeDoor,
} from "@/interaction/catalog";
import { playJarvisClip } from "@/interaction/jarvisAudio";
import { useInteractionStore } from "@/stores/useInteractionStore";
import { playerPosRef, useMansionStore } from "@/stores/useMansionStore";

interface RegisteredTarget {
  id: string;
  archetype: string;
  category: InteractionCategory;
  object: THREE.Object3D;
  center: THREE.Vector3;
  restPos: THREE.Vector3;
  restQuat: THREE.Quaternion;
  doorMode?: "hinge" | "slide_left" | "slide_right" | "rollup";
  animProgress: number;
  customPrompt?: () => string;
  onActivate?: () => void;
}

interface WorldTerminalDef {
  id: string;
  position: [number, number, number];
  category: InteractionCategory;
  label: string;
  accent: string;
  getPrompt: () => string;
  onTrigger: () => void;
}

const GARAGE_BAY_DOSSIER: CatalogEntry = {
  archetype: "garage_vehicle_bay",
  title: "UNDERGROUND VEHICLE ENGINEERING BAY",
  subtitle: "Sub-Level 01 • 6-Bay Turntable & Hydraulics",
  category: "garage_bay",
  actionVerb: "Inspect Vehicle Engineering Bay",
  audioClip: "accessing.wav",
  specs: [
    { label: "CAPACITY", value: "6 Performance Chassis Bays" },
    { label: "CONFIG", value: "Hot-Rod / Saleen S7 / Audi R8 e-tron Slots" },
    { label: "HYDRAULICS", value: "Dual-Post Diagnostic Lifts Online" },
    { label: "EGRESS", value: "Malibu Cliff Tunnel Ramp Active" },
  ],
  description:
    "Subterranean vehicle fabrication and storage bay positioned directly opposite the Mark II–V Hall of Armor alcoves. Original mod vehicle_0..5.cfg spawn profiles verified.",
};

export function InteractionSystem() {
  const { scene, camera } = useThree();
  const targetsRef = useRef<Map<string, RegisteredTarget>>(new Map());
  const hubNodesRef = useRef<THREE.Object3D[]>([]);
  const beaconRefs = useRef<Map<string, THREE.Object3D>>(new Map());
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const scanTimer = useRef(0);
  const detectTimer = useRef(0);
  const lastChildHash = useRef(0);

  const selectCameraPreset = useMansionStore((s) => s.selectCameraPreset);

  const worldTerminals: WorldTerminalDef[] = useMemo(
    () => [
      {
        id: "lift_living_to_workshop",
        position: [-5.2, 32.92, -8.8],
        category: "elevator",
        label: "LIFT -> HALL OF ARMOR",
        accent: "#00C8E8",
        getPrompt: () => "Take Workshop Lift to Hall of Armor (-7.8m)",
        onTrigger: () => {
          playJarvisClip("accessing.wav");
          useInteractionStore.getState().flashBanner("VERTICAL TRANSIT // SUB-LEVEL 01 HALL OF ARMOR");
          selectCameraPreset("hall_of_armor");
        },
      },
      {
        id: "lift_living_to_trophy",
        position: [3.2, 32.92, -2.4],
        category: "elevator",
        label: "LIFT -> UPPER SUITE",
        accent: "#42A9FF",
        getPrompt: () => "Ascend to Upper Master & Trophy Suite (+4.6m)",
        onTrigger: () => {
          playJarvisClip("accessing.wav");
          useInteractionStore.getState().flashBanner("VERTICAL TRANSIT // UPPER TROPHY SUITE");
          selectCameraPreset("trophy");
        },
      },
      {
        id: "lift_trophy_to_living",
        position: [6.5, 37.52, 0.8],
        category: "elevator",
        label: "LIFT -> LIVING ROTUNDA",
        accent: "#00C8E8",
        getPrompt: () => "Descend to Main Living Rotunda",
        onTrigger: () => {
          playJarvisClip("accessing.wav");
          useInteractionStore.getState().flashBanner("VERTICAL TRANSIT // MAIN LIVING ROTUNDA");
          selectCameraPreset("living");
        },
      },
      {
        id: "lift_workshop_to_living",
        position: [-5.8, 25.16, -4.4],
        category: "elevator",
        label: "LIFT -> MAIN FLOOR",
        accent: "#00C8E8",
        getPrompt: () => "Take Lift Up to Main Living Rotunda (+7.8m)",
        onTrigger: () => {
          playJarvisClip("accessing.wav");
          useInteractionStore.getState().flashBanner("VERTICAL TRANSIT // MAIN LIVING ROTUNDA");
          selectCameraPreset("living");
        },
      },
      {
        id: "lift_workshop_to_hub",
        position: [-7.4, 25.16, -8.8],
        category: "elevator",
        label: "LIFT -> SUIT HUB MK42",
        accent: "#F0A64A",
        getPrompt: () => "Descend to Sub-Basement Mark XLII Suit Hub (-3.9m)",
        onTrigger: () => {
          playJarvisClip("accessing.wav");
          useInteractionStore.getState().flashBanner("VERTICAL TRANSIT // SUB-BASEMENT SUIT HUB");
          selectCameraPreset("suit_hub");
        },
      },
      {
        id: "lift_hub_to_workshop",
        position: [-8.6, 21.23, -7.2],
        category: "elevator",
        label: "LIFT -> HALL OF ARMOR",
        accent: "#00C8E8",
        getPrompt: () => "Ascend to Hall of Armor & Garage (+3.9m)",
        onTrigger: () => {
          playJarvisClip("accessing.wav");
          useInteractionStore.getState().flashBanner("VERTICAL TRANSIT // SUB-LEVEL 01 HALL OF ARMOR");
          selectCameraPreset("hall_of_armor");
        },
      },
      {
        id: "ctrl_workshop_lights",
        position: [-2.4, 25.16, -3.2],
        category: "environment_control",
        label: "LIGHTING & BAY POWER",
        accent: "#30D69A",
        getPrompt: () =>
          `Cycle Mansion Lighting Mode (Current: ${useInteractionStore
            .getState()
            .interiorLightMode.replace("_", " ")
            .toUpperCase()})`,
        onTrigger: () => {
          useInteractionStore.getState().cycleInteriorLightMode();
        },
      },
      {
        id: "ctrl_garage_vehicle_bay",
        position: [-6.8, 25.16, -11.2],
        category: "garage_bay",
        label: "VEHICLE BAY TELEMETRY",
        accent: "#42A9FF",
        getPrompt: () => "Inspect Underground Vehicle Engineering Bay",
        onTrigger: () => {
          useInteractionStore.getState().openInspection(GARAGE_BAY_DOSSIER);
        },
      },
    ],
    [selectCameraPreset]
  );

  // Register custom world terminals into targetsRef
  useEffect(() => {
    for (const wt of worldTerminals) {
      const obj = beaconRefs.current.get(wt.id);
      if (!obj) continue;
      const center = new THREE.Vector3(wt.position[0], wt.position[1] + 0.85, wt.position[2]);
      targetsRef.current.set(wt.id, {
        id: wt.id,
        archetype: wt.id,
        category: wt.category,
        object: obj,
        center,
        restPos: obj.position.clone(),
        restQuat: obj.quaternion.clone(),
        animProgress: 0,
        customPrompt: wt.getPrompt,
        onActivate: wt.onTrigger,
      });
    }
  }, [worldTerminals]);

  // Press E to trigger focused interaction, Escape to close modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const store = useInteractionStore.getState();
      if (e.code === "Escape") {
        if (store.inspectedItem) store.closeInspection();
        if (store.jarvisOpen) store.setJarvisOpen(false);
        return;
      }
      if (e.code === "KeyE") {
        if (!useMansionStore.getState().entered) return;
        if (store.inspectedItem) {
          store.closeInspection();
          return;
        }
        if (store.jarvisOpen) {
          store.setJarvisOpen(false);
          return;
        }
        if (store.focused?.onTrigger) {
          if (document.pointerLockElement && (store.focused.category === "jarvis_terminal" || store.focused.category === "armor_suit" || store.focused.category === "artifact" || store.focused.category === "garage_bay")) {
            document.exitPointerLock?.();
          }
          store.focused.onTrigger();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // 1. Periodically scan streamed GLB zones for newly mounted interactive GTA V nodes
    scanTimer.current += dt;
    if (scanTimer.current >= 1.0) {
      scanTimer.current = 0;
      let nodeCount = 0;
      scene.traverse(() => {
        nodeCount++;
      });
      if (nodeCount !== lastChildHash.current) {
        lastChildHash.current = nodeCount;
        const hubs: THREE.Object3D[] = [];

        scene.traverse((obj) => {
          const ud = obj.userData || {};
          const arch: string = (ud.archetype || "").toLowerCase();
          const kind: string = ud.kind || "";

          if (arch === "hub" || arch === "hub2") {
            hubs.push(obj);
          }

          const isGate = obj.name.toLowerCase().includes("prop_starkgate_ld") && !obj.name.endsWith("_m0") && !obj.name.endsWith("_m1");
          if (!arch && !isGate) return;

          const effArch = arch || "prop_starkgate_ld";
          const effKind = isGate ? "door" : kind;
          if (effKind !== "door" && effKind !== "inspectable_hero") return;

          const key = obj.uuid;
          if (targetsRef.current.has(key)) return;

          const box = new THREE.Box3().setFromObject(obj);
          if (box.isEmpty()) return;
          const center = new THREE.Vector3();
          box.getCenter(center);

          if (effKind === "door") {
            let doorMode: RegisteredTarget["doorMode"] = "hinge";
            if (effArch.includes("lab_door_l")) doorMode = "slide_left";
            else if (effArch.includes("lab_door_r")) doorMode = "slide_right";
            else if (effArch.includes("garage_door")) doorMode = "rollup";

            const doorLabel = describeDoor(effArch);
            targetsRef.current.set(key, {
              id: key,
              archetype: effArch,
              category: "door",
              object: obj,
              center,
              restPos: obj.position.clone(),
              restQuat: obj.quaternion.clone(),
              doorMode,
              animProgress: 0,
              customPrompt: () => {
                const isOpen = Boolean(useInteractionStore.getState().openDoors[key]);
                return `${isOpen ? "Close" : "Open"} ${doorLabel}`;
              },
              onActivate: () => {
                useInteractionStore.getState().toggleDoor(key);
              },
            });
          } else if (effKind === "inspectable_hero") {
            const catEntry = INTERACTION_CATALOG[effArch];
            if (!catEntry) return;
            targetsRef.current.set(key, {
              id: key,
              archetype: effArch,
              category: catEntry.category,
              object: obj,
              center,
              restPos: obj.position.clone(),
              restQuat: obj.quaternion.clone(),
              animProgress: 0,
              customPrompt: () => catEntry.actionVerb,
              onActivate: () => {
                if (catEntry.category === "jarvis_terminal") {
                  useInteractionStore.getState().setJarvisOpen(true);
                } else if (effArch === "hub") {
                  useInteractionStore.getState().toggleHubRotating();
                } else {
                  useInteractionStore.getState().openInspection(catEntry);
                }
              },
            });
          }
        });
        hubNodesRef.current = hubs;
      }
    }

    // 2. Animate all registered doors smoothly + sub-basement rotary Suit Hub
    const openMap = useInteractionStore.getState().openDoors;
    const yAxis = new THREE.Vector3(0, 1, 0);
    targetsRef.current.forEach((t) => {
      if (t.category !== "door") return;
      const goal = openMap[t.id] ? 1 : 0;
      if (Math.abs(t.animProgress - goal) < 0.001) return;
      t.animProgress = THREE.MathUtils.lerp(t.animProgress, goal, 1 - Math.exp(-dt * 6.5));

      if (t.doorMode === "hinge") {
        const qRot = new THREE.Quaternion().setFromAxisAngle(yAxis, t.animProgress * 1.38);
        t.object.quaternion.copy(t.restQuat).multiply(qRot);
      } else if (t.doorMode === "slide_left" || t.doorMode === "slide_right") {
        const sign = t.doorMode === "slide_left" ? -1 : 1;
        const localOffset = new THREE.Vector3(sign * 1.45 * t.animProgress, 0, 0).applyQuaternion(t.restQuat);
        t.object.position.copy(t.restPos).add(localOffset);
      } else if (t.doorMode === "rollup") {
        t.object.position.set(
          t.restPos.x,
          t.restPos.y + 2.15 * t.animProgress,
          t.restPos.z
        );
      }
    });

    if (useInteractionStore.getState().hubRotating) {
      for (const h of hubNodesRef.current) {
        h.rotation.y += dt * 0.28;
      }
    }

    // 3. Throttled (15 Hz) Raycast + Proximity Contextual Target Detection
    detectTimer.current += dt;
    if (detectTimer.current >= 0.066) {
      detectTimer.current = 0;
      const mState = useMansionStore.getState();
      if (!mState.entered) return;

      const refOrigin = new THREE.Vector3(playerPosRef.x, playerPosRef.y, playerPosRef.z);
      const maxRange = 4.2;

      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
      const camDir = raycaster.ray.direction;

      let best: RegisteredTarget | null = null;
      let bestScore = Infinity;

      targetsRef.current.forEach((t) => {
        const dist = refOrigin.distanceTo(t.center);
        if (dist > maxRange) return;

        // Score combines distance + view-cone alignment from camera toward object center
        const toTarget = new THREE.Vector3().subVectors(t.center, camera.position).normalize();
        const dot = camDir.dot(toTarget);
        if (dot < 0.42 && dist > 1.8) return;

        const anglePenalty = (1 - dot) * 5.5;
        const score = dist + anglePenalty;
        if (score < bestScore) {
          bestScore = score;
          best = t;
        }
      });

      const curFocused = useInteractionStore.getState().focused;
      if (best) {
        const bt = best as RegisteredTarget;
        const prompt = bt.customPrompt ? bt.customPrompt() : `Interact with ${bt.archetype}`;
        const dist = Number(refOrigin.distanceTo(bt.center).toFixed(1));
        if (!curFocused || curFocused.id !== bt.id || curFocused.prompt !== prompt) {
          useInteractionStore.getState().setFocused({
            id: bt.id,
            archetype: bt.archetype,
            category: bt.category,
            prompt,
            distance: dist,
            onTrigger: bt.onActivate,
          });
        }
      } else if (curFocused !== null) {
        useInteractionStore.getState().setFocused(null);
      }
    }
  });

  // Expose all registered door IDs globally on window for JARVIS Lockdown toggle
  useEffect(() => {
    (window as unknown as { __getStarkDoorIds?: () => string[] }).__getStarkDoorIds = () => {
      const ids: string[] = [];
      targetsRef.current.forEach((t) => {
        if (t.category === "door") ids.push(t.id);
      });
      return ids;
    };
  }, []);

  return (
    <group name="StarkInteractiveBeacons">
      {worldTerminals.map((wt) => (
        <group
          key={wt.id}
          position={wt.position}
          ref={(el) => {
            if (el) beaconRefs.current.set(wt.id, el);
          }}
        >
          {/* Restrained floor ring + slim Stark terminal kiosk */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
            <ringGeometry args={[0.34, 0.42, 28]} />
            <meshBasicMaterial color={wt.accent} transparent opacity={0.75} side={THREE.DoubleSide} />
          </mesh>
          <mesh castShadow position={[0, 0.55, 0]}>
            <cylinderGeometry args={[0.045, 0.06, 1.05, 12]} />
            <meshStandardMaterial color="#101c29" metalness={0.7} roughness={0.25} />
          </mesh>
          <mesh position={[0, 1.1, 0]}>
            <boxGeometry args={[0.28, 0.18, 0.04]} />
            <meshStandardMaterial
              color="#0d1a26"
              emissive={wt.accent}
              emissiveIntensity={1.4}
              roughness={0.2}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
