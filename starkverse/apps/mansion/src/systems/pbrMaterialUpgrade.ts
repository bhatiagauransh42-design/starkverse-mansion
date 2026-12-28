import * as THREE from "three";
import {
  getBrushedMetalPBR,
  getConcretePBR,
  getMarblePBR,
} from "@/systems/proceduralPBR";

/**
 * High-Detail Artifact-Free PBR Material Upgrader:
 * - Upgrades ALL Iron Man suits, Hall of Armor bays, Vision, and metallic MCU artifacts
 *   to glossy automotive clearcoat MeshPhysicalMaterial with real-life HDRI reflections.
 * - Replaces the flat/purple missing GTA V Living Rotunda floor material with veined
 *   Italian travertine marble PBR (albedo + normal + roughness).
 * - Uses THREE.FrontSide on opaque geometry + polygonOffset separation between
 *   exterior and interior shells to eliminate tearing and camera-turn color shifts.
 */
export function upgradeObjectMaterials(
  root: THREE.Object3D,
  maxAniso: number,
  enableShadows = false,
  layerRole: "exterior" | "interior" | "prop" = "prop"
) {
  const marble = getMarblePBR();
  const concrete = getConcretePBR();
  const metal = getBrushedMetalPBR();

  const applyRepeat = (tex: THREE.CanvasTexture, rx: number, ry: number) => {
    tex.repeat.set(rx, ry);
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    return tex;
  };

  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = enableShadows;
    mesh.receiveShadow = true;

    const tuneOne = (mat: THREE.Material): THREE.Material => {
      if (!mat) return mat;
      const std = mat as THREE.MeshStandardMaterial;

      if (std.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        std.map.anisotropy = maxAniso;
        std.map.wrapS = THREE.RepeatWrapping;
        std.map.wrapT = THREE.RepeatWrapping;
      }
      if (std.normalMap) {
        std.normalMap.anisotropy = maxAniso;
        std.normalMap.wrapS = THREE.RepeatWrapping;
        std.normalMap.wrapT = THREE.RepeatWrapping;
        std.normalScale.set(1.0, 1.0);
      }
      if (std.roughnessMap) {
        std.roughnessMap.anisotropy = maxAniso;
      }
      std.vertexColors = false;

      const lname = `${std.name || ""} ${mesh.name || ""}`.toLowerCase();

      // 1. Reflective Glass & Skylights
      if (lname.includes("glass") || lname.includes("window")) {
        const glass = new THREE.MeshPhysicalMaterial({
          name: std.name,
          color: new THREE.Color("#d8eef9"),
          transparent: true,
          opacity: 0.22,
          roughness: 0.05,
          metalness: 0.1,
          ior: 1.52,
          reflectivity: 0.92,
          clearcoat: 0.9,
          clearcoatRoughness: 0.04,
          envMapIntensity: 1.9,
          depthWrite: false,
          side: THREE.FrontSide,
        });
        mesh.castShadow = false;
        mesh.renderOrder = 6;
        return glass;
      }

      // 2. Infinity Pool Water
      if (lname.includes("water")) {
        const water = new THREE.MeshPhysicalMaterial({
          name: std.name,
          color: new THREE.Color("#1e8fb2"),
          map: std.map ?? null,
          normalMap: std.normalMap ?? null,
          transparent: true,
          opacity: 0.76,
          roughness: 0.05,
          metalness: 0.06,
          ior: 1.333,
          clearcoat: 0.9,
          clearcoatRoughness: 0.04,
          envMapIntensity: 1.8,
          depthWrite: false,
        });
        mesh.castShadow = false;
        mesh.renderOrder = 4;
        return water;
      }

      // 2b. Cutout Foliage, Trees, Palm Fronds, Bushes & Wire Racks (fix black/tan opaque billboards!)
      const isCutoutFoliage =
        lname.includes("trees") ||
        lname.includes("cutout") ||
        lname.includes("foliage") ||
        lname.includes("leaf") ||
        lname.includes("leaves") ||
        lname.includes("frond") ||
        lname.includes("palm") ||
        lname.includes("bush") ||
        lname.includes("hedge") ||
        lname.includes("fern") ||
        lname.includes("vine") ||
        lname.includes("starkveg");

      if (isCutoutFoliage && !(lname.includes("default") && lname.includes("starkveg1"))) {
        std.alphaTest = 0.38;
        std.transparent = false;
        std.depthWrite = true;
        std.side = THREE.DoubleSide;
        std.polygonOffset = false;
        std.roughness = 0.82;
        std.metalness = 0.0;
        std.envMapIntensity = 0.42;
        if (std.map) {
          std.map.colorSpace = THREE.SRGBColorSpace;
          std.map.anisotropy = maxAniso;
        }
        std.needsUpdate = true;
        mesh.castShadow = false;
        return std;
      }

      // 2c. GTA V Exterior Island Terrain (shader_8bbe541f / fur shader_c6ad0255)
      // Must be DoubleSide — GTA V terrain exports contain mixed triangle winding,
      // and forcing FrontSide culls half the triangles creating giant holes in the ground!
      if (lname.includes("shader_8bbe541f") || lname.includes("shader_c6ad0255") || lname.includes("island_0") || lname.includes("island_fur")) {
        std.side = THREE.DoubleSide;
        std.transparent = false;
        std.depthWrite = true;
        std.polygonOffset = false;
        std.roughness = 0.88;
        std.metalness = 0.0;
        std.envMapIntensity = 0.55;
        std.needsUpdate = true;
        return std;
      }

      // Apply clean depth-bias separation between overlapping exterior & interior GTA V shells
      if (layerRole === "exterior") {
        std.polygonOffset = true;
        std.polygonOffsetFactor = 2;
        std.polygonOffsetUnits = 2;
      } else if (layerRole === "interior") {
        std.polygonOffset = true;
        std.polygonOffsetFactor = -1;
        std.polygonOffsetUnits = -1;
      }

      std.side = THREE.FrontSide;
      std.depthWrite = true;

      // 3. Iron Man Armor Suits & Metallic MCU Artifacts — real automotive clearcoat reflections!
      // (Vision is tuned separately below so his crimson/teal/gold suit doesn't blow out silver-white)
      if (lname.includes("vision")) {
        const visionMat = new THREE.MeshPhysicalMaterial({
          name: std.name,
          color: std.color ? std.color.clone().multiplyScalar(1.05) : new THREE.Color("#ffffff"),
          map: std.map ?? null,
          normalMap: std.normalMap ?? null,
          roughnessMap: std.roughnessMap ?? null,
          metalness: 0.24,
          roughness: 0.42,
          clearcoat: 0.28,
          clearcoatRoughness: 0.32,
          envMapIntensity: 0.78,
          side: THREE.FrontSide,
        });
        return visionMat;
      }

      // Darken Vision's medical cradle/table base to sleek dark brushed titanium like the reference
      if (
        lname.includes("mh_v_plasticwhite") ||
        lname.includes("mh_v_embtablemetal") ||
        lname.includes("mh_v_embtablemtl")
      ) {
        const cradleMat = new THREE.MeshStandardMaterial({
          name: std.name,
          color: new THREE.Color(lname.includes("plasticwhite") ? "#1b222c" : "#2b333d"),
          normalMap: std.normalMap ?? applyRepeat(metal.normalMap, 2, 2),
          metalness: 0.62,
          roughness: 0.36,
          envMapIntensity: 0.9,
          side: THREE.FrontSide,
        });
        return cradleMat;
      }

      const isHeroSuit =
        lname.includes("mk2") ||
        lname.includes("mk3") ||
        lname.includes("mk4") ||
        lname.includes("mk5") ||
        lname.includes("mk42") ||
        lname.includes("immk") ||
        lname.includes("undersuit") ||
        lname.includes("armor") ||
        lname.includes("gauntlet") ||
        lname.includes("shield") ||
        lname.includes("scepter") ||
        lname.includes("loki") ||
        lname.includes("briefcase") ||
        lname.includes("chrome") ||
        lname.includes("mirror");

      if (isHeroSuit) {
        const isMk2Chrome = lname.includes("mk2") || lname.includes("mirror") || lname.includes("chrome");
        const phys = new THREE.MeshPhysicalMaterial({
          name: std.name,
          color: std.color ? std.color.clone() : new THREE.Color("#ffffff"),
          map: std.map ?? (lname.includes("mirror") ? null : applyRepeat(metal.map, 2, 2)),
          normalMap: std.normalMap ?? (lname.includes("mirror") ? null : applyRepeat(metal.normalMap, 2, 2)),
          roughnessMap: std.roughnessMap ?? null,
          emissive: std.emissive ? std.emissive.clone() : new THREE.Color("#000000"),
          emissiveMap: std.emissiveMap ?? null,
          emissiveIntensity: Math.max(std.emissiveIntensity ?? 0, std.emissiveMap ? 1.85 : 0),
          metalness: isMk2Chrome ? 0.98 : 0.9,
          roughness: lname.includes("mirror") ? 0.02 : isMk2Chrome ? 0.08 : 0.14,
          clearcoat: 1.0,
          clearcoatRoughness: isMk2Chrome ? 0.03 : 0.04,
          envMapIntensity: isMk2Chrome ? 2.85 : 2.5,
          side: THREE.FrontSide,
        });
        return phys;
      }

      // 4. Fix the purple blank_normal floor (shader_a156d354__blank_normal, RGB 132,129,255)
      //    and any missing GTA V shared fallback surfaces!
      const isBadFallback =
        !std.map ||
        lname.includes("blank_normal") ||
        lname.includes("shader_a156d354") ||
        lname.includes("starkmansion_interior_shell") ||
        lname.includes("default__grey") ||
        lname.includes("default_spec__grey") ||
        lname.includes("solidgrey");

      if (isBadFallback) {
        const wantMarble =
          lname.includes("blank_normal") ||
          lname.includes("shader_a156d354") ||
          lname.includes("interior_shell") ||
          lname.includes("floor") ||
          lname.includes("tile") ||
          lname.includes("marble") ||
          lname.includes("granite") ||
          lname.includes("grey");
        if (wantMarble) {
          std.color = new THREE.Color("#e8e4dc");
          std.map = applyRepeat(marble.map, 6, 6);
          std.normalMap = applyRepeat(marble.normalMap, 6, 6);
          std.roughnessMap = applyRepeat(marble.roughnessMap, 6, 6);
          std.roughness = 0.72;
          std.metalness = 0.05;
          std.envMapIntensity = 1.35;
          std.needsUpdate = true;
          return std;
        }
        if (lname.includes("metal") || lname.includes("steel") || lname.includes("iron") || lname.includes("hub") || lname.includes("railing")) {
          std.color = new THREE.Color("#d0d6dc");
          std.map = applyRepeat(metal.map, 2, 2);
          std.normalMap = applyRepeat(metal.normalMap, 2, 2);
          std.roughnessMap = applyRepeat(metal.roughnessMap, 2, 2);
          std.roughness = 0.65;
          std.metalness = 0.8;
          std.envMapIntensity = 1.45;
          std.needsUpdate = true;
          return std;
        }
        std.color = new THREE.Color("#eae6de");
        std.map = applyRepeat(concrete.map, 3, 3);
        std.normalMap = applyRepeat(concrete.normalMap, 3, 3);
        std.roughnessMap = applyRepeat(concrete.roughnessMap, 3, 3);
        std.roughness = 0.9;
        std.metalness = 0.02;
        std.envMapIntensity = 0.9;
        std.needsUpdate = true;
        return std;
      }

      // 5. Enhance textured marble/tile/metal surfaces with crisp balanced reflections
      if (lname.includes("marble") || lname.includes("tile") || lname.includes("granite") || lname.includes("floor")) {
        std.roughness = Math.min(std.roughness ?? 0.5, 0.34);
        std.envMapIntensity = 1.3;
      } else if (lname.includes("metal") || lname.includes("steel") || lname.includes("hub")) {
        std.metalness = Math.max(std.metalness ?? 0, 0.75);
        std.envMapIntensity = 1.45;
      } else {
        std.envMapIntensity = 0.92;
      }

      return std;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(tuneOne);
    } else if (mesh.material) {
      mesh.material = tuneOne(mesh.material);
    }
  });
}
