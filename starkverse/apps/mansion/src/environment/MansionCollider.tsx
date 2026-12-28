"use client";

import { useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import * as THREE from "three";

interface MansionColliderProps {
  onReady?: () => void;
}

/**
 * Zero-copy Rapier TrimeshCollider built directly from mansion_collision.glb
 * TypedArray buffers (instant <5ms mount — no 67k-vertex JS Vector3 loop).
 */
export function MansionCollider({ onReady }: MansionColliderProps) {
  const { scene } = useGLTF("/models/collision/mansion_collision.glb");

  const trimeshData = useMemo(() => {
    let vertices: Float32Array | null = null;
    let indices: Uint32Array | null = null;

    scene.traverse((obj) => {
      if (vertices || !(obj as THREE.Mesh).isMesh) return;
      const geo = (obj as THREE.Mesh).geometry;
      const posAttr = geo.attributes.position;
      if (!posAttr) return;

      vertices = posAttr.array as Float32Array;
      if (geo.index) {
        const idxArr = geo.index.array;
        indices =
          idxArr instanceof Uint32Array
            ? idxArr
            : Uint32Array.from(idxArr);
      }
    });

    return vertices && indices ? { vertices, indices } : null;
  }, [scene]);

  useEffect(() => {
    if (trimeshData) {
      onReady?.();
    }
  }, [trimeshData, onReady]);

  if (!trimeshData) return null;

  return (
    <RigidBody type="fixed" colliders={false} friction={0.15} restitution={0}>
      <TrimeshCollider args={[trimeshData.vertices, trimeshData.indices]} />
    </RigidBody>
  );
}

useGLTF.preload("/models/collision/mansion_collision.glb");
