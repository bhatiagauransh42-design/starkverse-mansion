"""
GTA V RSC7 Meta ('PRD0', version 2) Parser for .ymap and .ytyp files.
Self-describing binary reflection parser that extracts CMapData entities
(exact world positions, quaternion rotations, scales, archetype names) and
CMapTypes / CMloArchetypeDef (rooms, portals, interior entity placements).
"""

import json
import struct
import sys
from pathlib import Path

from rsc7_common import Rsc7Reader
from rsc7_ydr import joaat

# Known GTA V Meta struct and field names for Jenkins OAAT hash lookup
META_NAMES = [
    # Structs
    "CMapData", "CEntityDef", "CMloInstanceDef", "CMapTypes",
    "CBaseArchetypeDef", "CTimeArchetypeDef", "CMloArchetypeDef",
    "CMloRoomDef", "CMloPortalDef", "CMloEntitySet", "CExtensionDefLightEffect",
    "CLightAttrDef", "CDistantLODLight", "CBlockDesc", "CMapParentTxds",
    "rage__fwGrassInstanceListDef", "rage__fwArchetypeDef",
    # CMapData / CEntityDef fields
    "name", "parent", "flags", "contentFlags", "streamingExtentsMin", "streamingExtentsMax",
    "entitiesExtentsMin", "entitiesExtentsMax", "entities", "containerLods",
    "boxOccluders", "occludeModels", "physicsDictionaries", "instancedData",
    "timeCycleModifiers", "carGenerators", "LODLightsSOA", "DistantLODLightsSOA",
    "block", "archetypeName", "guid", "position", "rotation", "scaleXY", "scaleZ",
    "parentIndex", "lodDist", "childLodDist", "lodLevel", "numChildren",
    "priorityLevel", "extensions", "ambientOcclusionMultiplier", "artificialAmbientOcclusion",
    "tintValue", "groupId", "floorId", "defaultEntitySets", "numExitPortals", "MLOInstflags",
    # CMapTypes / CBaseArchetypeDef / CMloArchetypeDef fields
    "archetypes", "compositeEntityTypes", "dependencies", "lodDist", "flags",
    "specialAttribute", "bbMin", "bbMax", "bsCentre", "bsRadius", "hdTextureDist",
    "textureDictionary", "clipDictionary", "drawableDictionary", "physicsDictionary",
    "assetType", "assetName", "mloFlags", "rooms", "portals", "entitySets", "timeCycleModifiers",
    "portalCount", "floorId", "exteriorVisibiltyDepth", "attachedObjects", "blend",
    "timecycleName", "secondaryTimecycleName", "roomFrom", "roomTo", "mirrorPriority",
    "opacity", "audioOcclusion", "corners",
    # Light fields
    "posn", "colour", "flashiness", "intensity", "falloff", "falloffExponent",
    "coneInnerAngle", "coneOuterAngle", "lightType", "cullingPlane", "direction", "tangent",
]

def joaat_cs(s: str) -> int:
    """Case-sensitive Jenkins one-at-a-time hash (used by GTA V parMeta struct/field names)."""
    h = 0
    for ch in s.encode("ascii", errors="ignore"):
        h = (h + ch) & 0xFFFFFFFF
        h = (h + ((h << 10) & 0xFFFFFFFF)) & 0xFFFFFFFF
        h ^= (h >> 6)
    h = (h + ((h << 3) & 0xFFFFFFFF)) & 0xFFFFFFFF
    h ^= (h >> 11)
    h = (h + ((h << 15) & 0xFFFFFFFF)) & 0xFFFFFFFF
    return h


META_HASH_MAP = {}
for _n in META_NAMES:
    META_HASH_MAP[joaat(_n)] = _n
    META_HASH_MAP[joaat_cs(_n)] = _n


def build_asset_hash_map(dlc_unpacked_dir: Path) -> dict[int, str]:
    """Hash every .ydr/.ydd/.ytd/.ybn/.ytyp/.ymap stem in dlc_unpacked for exact archetype resolution."""
    hmap = dict(META_HASH_MAP)
    for f in dlc_unpacked_dir.rglob("*"):
        if f.is_file():
            stem = f.stem.lower()
            hmap[joaat(stem)] = stem
            # Also add common variations (without hi@, with _milo_, etc.)
            if stem.startswith("hi@"):
                hmap[joaat(stem[3:])] = stem[3:]
            hmap[joaat(f.name.lower())] = f.name.lower()
    # Add known starkmansion MLO / room / entity names
    extra = [
        "starkmansion_interior_1", "starkmansion_interior_2", "starkmansion_bathroom",
        "starkmansion_exterior_pool", "starkmansion_milo", "starkmansion_milo_",
        "starkmansion_int1_milo", "starkmansion_int2_milo", "stark_milo",
        "limbo", "main", "garage", "workshop", "living", "bedroom", "bathroom",
        "hallway", "pool", "gym", "cinema", "bar", "lab", "office", "underground",
    ]
    for e in extra:
        hmap[joaat(e)] = e
    return hmap


# Meta StructureEntryDataType enum (GTA V PC)
DT_BOOL = 0x01
DT_SBYTE = 0x10
DT_UBYTE = 0x11
DT_SSHORT = 0x12
DT_USHORT = 0x13
DT_SINT = 0x14
DT_UINT = 0x15
DT_FLOAT = 0x21
DT_FLOAT_XYZ = 0x33
DT_FLOAT_XYZW = 0x34
DT_CHAR_PTR = 0x40
DT_DATA_BLOCK_PTR = 0x41
DT_CHAR_ARRAY = 0x42
DT_HASH = 0x4A
DT_ARRAY = 0x52
DT_ARRAY_OF_CHARS = 0x50
DT_ARRAY_OF_BYTES = 0x51
DT_STRUCT = 0x05
DT_STRUCT_PTR = 0x07  # Pointer to another DataBlock (8-byte MetaPointer)
DT_BYTE_ENUM = 0x60
DT_INT_ENUM = 0x61
DT_SHORT_FLAGS = 0x62
DT_INT_FLAGS1 = 0x63
DT_INT_FLAGS2 = 0x64


class MetaParser:
    def __init__(self, path: Path, hash_map: dict[int, str]):
        self.reader = Rsc7Reader(path)
        self.hmap = hash_map
        r = self.reader

        # Verify PRD0 magic at +0x10
        magic = r.u32(0x10)
        if magic != 0x50524430:
            raise ValueError(f"{path.name}: expected PRD0 magic at +0x10, got {hex(magic)}")

        self.root_block_idx = r.u32(0x18)  # Wait: check rootBlockIndex at +0x14 or +0x18
        # Let's read StructureInfos (+0x20 ptr, +0x40 count?), wait: check pgArray layout in Meta header!
        # In GTA V PC Meta (0x50 bytes):
        # +0x10: FileVFT / Unknown_10h ('PRD0' = 0x50524430)
        # +0x14: Unknown_14h (u16) + HasEncryptedStrings (u8) + pad
        # +0x18: RootBlockIndex (i32) -> 1-based index into DataBlocks!
        # +0x20: StructureInfosPtr (u64)
        # +0x28: EnumInfosPtr (u64)
        # +0x30: DataBlocksPtr (u64)
        # +0x38: NamePtr (u64)
        # +0x40: EncryptedStringsPtr (u64)
        # +0x48: StructureInfosCount (u16), EnumInfosCount (u16), DataBlocksCount (u16)
        self.root_block_idx = r.i32(0x1C)
        if self.root_block_idx == 0:
            self.root_block_idx = r.i32(0x18)
        si_ptr = r.ptr(0x20)
        db_ptr = r.ptr(0x30)
        si_cnt = r.u16(0x48)
        db_cnt = r.u16(0x4C)

        self.structs = {}
        for i in range(si_cnt):
            off = si_ptr + i * 32
            sname_hash = r.u32(off + 0x00)
            skey = r.u32(off + 0x04)
            entries_ptr = r.ptr(off + 0x10)
            ssize = r.i32(off + 0x18)
            ecnt = r.u16(off + 0x1E)
            fields = []
            for j in range(ecnt):
                eo = entries_ptr + j * 16
                fname_hash = r.u32(eo + 0x00)
                foff = r.i32(eo + 0x04)
                ftype = r.u8(eo + 0x08)
                fref_type = r.u8(eo + 0x09)
                fref_key = r.u32(eo + 0x0C)
                fields.append({
                    "name_hash": fname_hash,
                    "name": self.hmap.get(fname_hash, f"0x{fname_hash:08x}"),
                    "offset": foff,
                    "type": ftype,
                    "ref_type": fref_type,
                    "ref_key": fref_key,
                })
            self.structs[sname_hash] = {
                "name_hash": sname_hash,
                "name": self.hmap.get(sname_hash, f"struct_{sname_hash:08x}"),
                "size": ssize,
                "fields": fields,
            }

        self.blocks = []
        for i in range(db_cnt):
            off = db_ptr + i * 16
            sname_hash = r.u32(off + 0x00)
            dlen = r.i32(off + 0x04)
            dptr = r.ptr(off + 0x08)
            self.blocks.append({
                "index": i + 1,  # 1-based
                "struct_hash": sname_hash,
                "struct_name": self.hmap.get(sname_hash, f"struct_{sname_hash:08x}"),
                "length": dlen,
                "ptr": dptr,
            })

    def get_block(self, idx_1based: int):
        if idx_1based <= 0 or idx_1based > len(self.blocks):
            return None
        return self.blocks[idx_1based - 1]

    def read_value(self, base: int, f: dict, depth: int = 0):
        r = self.reader
        off = base + f["offset"]
        dt = f["type"]
        if off < 0 or off >= len(r.buf):
            return None

        if dt == DT_BOOL:
            return r.u8(off) != 0
        elif dt == DT_SBYTE:
            return struct.unpack_from("<b", r.buf, off)[0]
        elif dt == DT_UBYTE or dt == DT_BYTE_ENUM:
            return r.u8(off)
        elif dt == DT_SSHORT:
            return struct.unpack_from("<h", r.buf, off)[0]
        elif dt == DT_USHORT or dt == DT_SHORT_FLAGS:
            return r.u16(off)
        elif dt == DT_SINT or dt == DT_INT_ENUM or dt == DT_INT_FLAGS1 or dt == DT_INT_FLAGS2:
            return r.i32(off)
        elif dt == DT_UINT:
            return r.u32(off)
        elif dt == DT_FLOAT:
            return round(r.f32(off), 6)
        elif dt == DT_FLOAT_XYZ:
            return [round(v, 5) for v in r.vec3(off)]
        elif dt == DT_FLOAT_XYZW:
            return [round(v, 5) for v in r.vec4(off)]
        elif dt == DT_HASH:
            h = r.u32(off)
            return self.hmap.get(h, f"0x{h:08x}")
        elif dt == DT_CHAR_PTR:
            # Pointer into a string block: u32 blockIdx_and_off? Actually in Meta, CharPointer is (ptr u64) or MetaPointer (u32)
            # In GTA V Meta: CharPointer (0x40) is (data_idx u32, count u16, cap u16) -> 8 bytes or 16 bytes
            blk_idx = r.u32(off) & 0xFFF
            blk_off = (r.u32(off) >> 12) & 0xFFFFF
            blk = self.get_block(blk_idx)
            if blk and blk["ptr"] is not None:
                return r.cstr(blk["ptr"] + blk_off)
            return ""
        elif dt == DT_STRUCT:
            return self.read_struct(f["ref_key"], off, depth + 1)
        elif dt == DT_STRUCT_PTR:
            # MetaPointer (u32): low 12 bits = block index (1-based), high 20 bits = byte offset in block
            mp = r.u32(off)
            blk_idx = mp & 0xFFF
            blk_off = (mp >> 12) & 0xFFFFF
            blk = self.get_block(blk_idx)
            if blk and blk["ptr"] is not None and depth < 6:
                return self.read_struct(blk["struct_hash"], blk["ptr"] + blk_off, depth + 1)
            return None
        elif dt == DT_ARRAY:
            # Array_Structure / Array_uint / Array_Pointer:
            # +0x00: MetaPointer (u32: low 12 bits blockIdx, high 20 bits byteOff)
            # +0x08: count (u16), +0x0A: capacity (u16)
            mp = r.u32(off)
            cnt = r.u16(off + 8)
            blk_idx = mp & 0xFFF
            blk_off = (mp >> 12) & 0xFFFFF
            blk = self.get_block(blk_idx)
            if not blk or blk["ptr"] is None or cnt == 0 or depth >= 6:
                return []
            # Element type is stored in the struct field right before this one (name_hash == 0x100)
            elem_f = f.get("_elem")
            if not elem_f:
                return []
            out = []
            et = elem_f["type"]
            if et == DT_STRUCT:
                sdef = self.structs.get(elem_f["ref_key"])
                if not sdef or sdef["size"] <= 0:
                    return []
                for k in range(cnt):
                    out.append(self.read_struct(elem_f["ref_key"], blk["ptr"] + blk_off + k * sdef["size"], depth + 1))
            elif et == DT_STRUCT_PTR:
                for k in range(cnt):
                    ep = r.u32(blk["ptr"] + blk_off + k * 8)
                    eb = self.get_block(ep & 0xFFF)
                    eo = (ep >> 12) & 0xFFFFF
                    if eb and eb["ptr"] is not None:
                        out.append(self.read_struct(eb["struct_hash"], eb["ptr"] + eo, depth + 1))
            elif et == DT_HASH:
                for k in range(cnt):
                    h = r.u32(blk["ptr"] + blk_off + k * 4)
                    out.append(self.hmap.get(h, f"0x{h:08x}"))
            elif et == DT_UINT or et == DT_SINT:
                for k in range(cnt):
                    out.append(r.u32(blk["ptr"] + blk_off + k * 4))
            elif et == DT_FLOAT_XYZ:
                for k in range(cnt):
                    out.append([round(v, 5) for v in r.vec3(blk["ptr"] + blk_off + k * 16)])
            return out
        return None

    def read_struct(self, struct_hash: int, base: int, depth: int = 0) -> dict:
        sdef = self.structs.get(struct_hash)
        if not sdef:
            return {"_struct": f"0x{struct_hash:08x}"}
        res = {"_struct": sdef["name"]}
        fields = sdef["fields"]
        prev_elem = None
        for f in fields:
            if f["name_hash"] == 0x00000100:
                prev_elem = f
                continue
            if f["type"] == DT_ARRAY and prev_elem is not None:
                f = dict(f)
                f["_elem"] = prev_elem
                prev_elem = None
            val = self.read_value(base, f, depth)
            if val is not None:
                res[f["name"]] = val
        return res

    def parse_root(self) -> dict:
        blk = self.get_block(self.root_block_idx)
        if not blk or blk["ptr"] is None:
            return {}
        return self.read_struct(blk["struct_hash"], blk["ptr"], 0)


def main():
    dlc_dir = Path(r"assets\source\star-mansion-2.0.1a\extracted\dlc_unpacked")
    out_dir = Path(r"assets\converted\mansion\exports")
    out_dir.mkdir(parents=True, exist_ok=True)
    hmap = build_asset_hash_map(dlc_dir)

    ymaps = {}
    for yf in sorted(dlc_dir.rglob("*.ymap")):
        try:
            mp = MetaParser(yf, hmap)
            data = mp.parse_root()
            ents = data.get("entities", [])
            ymaps[yf.stem] = {
                "file": str(yf),
                "name": data.get("name", yf.stem),
                "entity_count": len(ents),
                "entities": ents,
            }
            print(f"YMAP {yf.stem:35s}: {len(ents):4d} entities")
        except Exception as e:
            print(f"YMAP {yf.stem:35s}: ERR {e}")

    ytyps = {}
    for yf in sorted(dlc_dir.rglob("*.ytyp")):
        try:
            mp = MetaParser(yf, hmap)
            data = mp.parse_root()
            archs = data.get("archetypes", [])
            ytyps[yf.stem] = {
                "file": str(yf),
                "archetype_count": len(archs),
                "archetypes": archs,
            }
            print(f"YTYP {yf.stem:35s}: {len(archs):4d} archetypes")
        except Exception as e:
            print(f"YTYP {yf.stem:35s}: ERR {e}")

    (out_dir / "ymap_placements.json").write_text(json.dumps(ymaps, indent=2), encoding="utf-8")
    (out_dir / "ytyp_archetypes.json").write_text(json.dumps(ytyps, indent=2), encoding="utf-8")
    print(f"\nWrote {out_dir / 'ymap_placements.json'} and {out_dir / 'ytyp_archetypes.json'}")


if __name__ == "__main__":
    main()
