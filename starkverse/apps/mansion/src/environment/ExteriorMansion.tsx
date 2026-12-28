"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { GRAPHICS_PRESETS } from "@/config/graphics";
import { useMansionStore } from "@/stores/useMansionStore";
import { upgradeObjectMaterials } from "@/systems/pbrMaterialUpgrade";
import { disposeObjectGPU } from "@/systems/gpuDisposal";

interface ExteriorInstance {
  archetype: string;
  source_ymap: string;
  position: [number, number, number];
  quaternion: [number, number, number, number];
  scale: [number, number, number];
}

interface ExteriorManifest {
  unique_archetypes: number;
  total_instances: number;
  archetypes: Record<string, { glb: string; triangles: number; vertices: number }>;
  instances: ExteriorInstance[];
}

function HardwareInstancedArchetype({
  arch,
  glbUrl,
  instances,
  anisotropy,
}: {
  arch: string;
  glbUrl: string;
  instances: ExteriorInstance[];
  anisotropy: number;
}) {
  const { scene } = useGLTF(glbUrl);
  const { gl } = useThree();
  const maxAniso = Math.min(anisotropy, gl.capabilities.getMaxAnisotropy());

  const instancedGroup = useMemo(() => {
    const template = scene.clone(true);
    upgradeObjectMaterials(template, maxAniso, false, "exterior");
    template.updateMatrixWorld(true);

    const submeshes: {
      geometry: THREE.BufferGeometry;
      material: THREE.Material | THREE.Material[];
      localMatrix: THREE.Matrix4;
    }[] = [];

    template.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        submeshes.push({
          geometry: m.geometry,
          material: m.material,
          localMatrix: m.matrixWorld.clone(),
        });
      }
    });

    const group = new THREE.Group();
    group.name = `instanced_${arch}`;
    const dummyMat = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();

    for (const sm of submeshes) {
      const imesh = new THREE.InstancedMesh(sm.geometry, sm.material, instances.length);
      imesh.castShadow = false;
      imesh.receiveShadow = true;
      imesh.frustumCulled = true;

      for (let i = 0; i < instances.length; i++) {
        const inst = instances[i];
        pos.set(...inst.position);
        quat.set(...inst.quaternion);
        scl.set(...inst.scale);
        dummyMat.compose(pos, quat, scl).multiply(sm.localMatrix);
        imesh.setMatrixAt(i, dummyMat);
      }
      imesh.instanceMatrix.needsUpdate = true;
      imesh.computeBoundingSphere();
      group.add(imesh);
    }

    return group;
  }, [arch, scene, instances, maxAniso]);

  useEffect(() => {
    return () => disposeObjectGPU(instancedGroup);
  }, [instancedGroup]);

  return <primitive object={instancedGroup} />;
}

function UniqueArchetypeInstances({
  glbUrl,
  instances,
  anisotropy,
  castShadow,
}: {
  glbUrl: string;
  instances: ExteriorInstance[];
  anisotropy: number;
  castShadow: boolean;
}) {
  const { scene } = useGLTF(glbUrl);
  const { gl } = useThree();
  const maxAniso = Math.min(anisotropy, gl.capabilities.getMaxAnisotropy());

  const clones = useMemo(() => {
    return instances.map((inst) => {
      const cloned = scene.clone(true);
      upgradeObjectMaterials(cloned, maxAniso, castShadow, "exterior");
      return { inst, cloned };
    });
  }, [scene, instances, maxAniso, castShadow]);

  useEffect(() => {
    return () => {
      for (const c of clones) disposeObjectGPU(c.cloned);
    };
  }, [clones]);

  return (
    <group>
      {clones.map(({ inst, cloned }, idx) => (
        <primitive
          key={`${inst.archetype}_${idx}`}
          object={cloned}
          position={inst.position}
          quaternion={inst.quaternion}
          scale={inst.scale}
        />
      ))}
    </group>
  );
}

/**
 * Staggered Progressive Exterior Loader (FPS-optimized, skips unused LOD1):
 * - Tier 1 (300ms): Main mansion exterior shell + pool
 * - Tier 2 (1200ms): Malibu cliff island terrain, statue, tennis court
 * - Tier 3 (2200ms): Instanced trees, bushes, coastal vegetation
 */
export function ExteriorMansion() {
  const [manifest, setManifest] = useState<ExteriorManifest | null>(null);
  const [tier, setTier] = useState(0);
  const graphicsPreset = useMansionStore((s) => s.graphicsPreset);
  const setLoadProgress = useMansionStore((s) => s.setLoadProgress);
  const anisotropy = GRAPHICS_PRESETS[graphicsPreset].anisotropy;

  useEffect(() => {
    let active = true;
    const t1 = setTimeout(() => active && setTier(1), 100);
    const t2 = setTimeout(() => active && setTier(2), 450);
    const t3 = setTimeout(() => active && setTier(3), 900);

    fetch("/models/exterior/exterior_scene_manifest.json")
      .then((r) => r.json())
      .then((data: ExteriorManifest) => {
        if (!active) return;
        setManifest(data);
        setLoadProgress(data.unique_archetypes, data.unique_archetypes);
      })
      .catch((err) => console.error("Failed to load exterior_scene_manifest.json:", err));

    return () => {
      active = false;
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [setLoadProgress]);

  const grouped = useMemo(() => {
    if (!manifest) return [];
    const map = new Map<string, ExteriorInstance[]>();
    for (const inst of manifest.instances) {
      const list = map.get(inst.archetype) ?? [];
      list.push(inst);
      map.set(inst.archetype, list);
    }
    return Array.from(map.entries())
      .filter(([arch]) => manifest.archetypes[arch]?.glb)
      .map(([arch, instances]) => {
        let archTier = 2;
        if (arch === "starkmansion_exterior" || arch.includes("pool")) archTier = 1;
        else if (instances.length >= 3 || arch.includes("tree") || arch.includes("bush") || arch.includes("veg")) {
          archTier = 3;
        }
        return {
          arch,
          archTier,
          glbUrl: manifest.archetypes[arch].glb,
          instances,
        };
      });
  }, [manifest]);

  if (!manifest || tier === 0) return null;

  return (
    <group name="StarMansionExteriorRoot">
      {grouped
        .filter((g) => g.archTier <= tier)
        .map((g) => (
          <Suspense key={g.arch} fallback={null}>
            {g.instances.length >= 3 ? (
              <HardwareInstancedArchetype
                arch={g.arch}
                glbUrl={g.glbUrl}
                instances={g.instances}
                anisotropy={anisotropy}
              />
            ) : (
              <UniqueArchetypeInstances
                glbUrl={g.glbUrl}
                instances={g.instances}
                anisotropy={anisotropy}
                castShadow={g.arch === "starkmansion_exterior"}
              />
            )}
          </Suspense>
        ))}
    </group>
  );
}
