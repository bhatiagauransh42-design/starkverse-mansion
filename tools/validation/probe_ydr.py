import sys
sys.path.insert(0, r"tools\conversion")
from rsc7_common import Rsc7Reader

r = Rsc7Reader(r"assets\source\star-mansion-2.0.1a\extracted\dlc_unpacked\x64\levels\gta5\starkmansion\stark_exterior_rpf\starkmansion_exterior.ydr")
print("Name:", r.cstr_ptr(0xA8))
print("BBoxMin:", r.vec3(0x30), "BBoxMax:", r.vec3(0x40))

sg = r.ptr(0x10)
print("ShaderGroup:", hex(sg))
emb_td = r.ptr(sg + 0x08)
print("Embedded TexDict:", hex(emb_td) if emb_td else None)
sh_arr = r.ptr(sg + 0x10)
sh_cnt = r.u16(sg + 0x18)
print(f"Shaders: ptr={hex(sh_arr)} count={sh_cnt}")

sh0 = r.ptr(sh_arr)
print("Shader0 off:", hex(sh0))
for o in range(0, 0x38, 8):
    print(f"  sh0 +0x{o:02x}: 0x{r.u64(sh0+o):016x}")

# High LOD models
mhigh = r.ptr(0x50)
print("ModelsHigh array:", hex(mhigh))
m_items = r.ptr(mhigh + 0x00)
m_cnt = r.u16(mhigh + 0x08)
print(f"ModelsHigh items={hex(m_items)} count={m_cnt}")
m0 = r.ptr(m_items)
print("Model0 off:", hex(m0))
for o in range(0, 0x38, 8):
    print(f"  m0 +0x{o:02x}: 0x{r.u64(m0+o):016x}")

g_items = r.ptr(m0 + 0x08)
g_cnt = r.u16(m0 + 0x10)
print(f"Geometries: items={hex(g_items)} count={g_cnt}")
g0 = r.ptr(g_items)
print("Geom0 off:", hex(g0))
for o in range(0, 0x98, 8):
    print(f"  g0 +0x{o:02x}: 0x{r.u64(g0+o):016x}")

vb = r.ptr(g0 + 0x18)
ib = r.ptr(g0 + 0x38)
print("VB0:", hex(vb) if vb else None, "IB0:", hex(ib) if ib else None)
if vb:
    for o in range(0, 0x40, 8):
        print(f"  vb +0x{o:02x}: 0x{r.u64(vb+o):016x}")
if ib:
    for o in range(0, 0x28, 8):
        print(f"  ib +0x{o:02x}: 0x{r.u64(ib+o):016x}")
