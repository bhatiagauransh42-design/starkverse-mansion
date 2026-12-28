import * as THREE from "three";

/**
 * Safely disposes cloned geometries, InstancedMeshes, and custom upgraded
 * MeshPhysicalMaterials on component unmount without breaking useGLTF cache textures.
 */
export function disposeObjectGPU(root: THREE.Object3D | null | undefined) {
  if (!root) return;
  root.traverse((obj) => {
    if ((obj as THREE.InstancedMesh).isInstancedMesh) {
      (obj as THREE.InstancedMesh).dispose();
    }
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      if (mesh.userData?.__ownedGeometry && mesh.geometry) {
        mesh.geometry.dispose();
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m && (m as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) {
          m.dispose();
        }
      }
    }
  });
}
