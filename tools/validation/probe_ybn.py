import struct, sys
sys.path.insert(0, r"tools\conversion")
from rsc7_common import Rsc7Reader

r = Rsc7Reader(r"assets\source\star-mansion-2.0.1a\extracted\dlc_unpacked\x64\levels\gta5\interiors\starkmansion_placement_rpf\starkmansion_interior1.ybn")
tr0 = 0x198020
for row in range(4):
    print(f"tr0 row{row}:", [round(x, 4) for x in r.vec4(tr0 + row * 16)])

p_off = 0x1702e0
for i in range(8):
    b = r.buf[p_off + i * 16 : p_off + (i + 1) * 16]
    u16s = struct.unpack("<8H", b)
    f0 = struct.unpack("<f", b[:4])[0]
    ptype = u16s[0] & 7
    print(f"poly[{i}]: ptype={ptype} f0={f0:.4f} u16s={u16s}")

# Also inspect child bound types across all 24 children!
ch_arr = r.ptr(0x70)
cnt = r.u16(0xA0)
types = []
for c in range(cnt):
    co = r.ptr(ch_arr + c * 8)
    types.append(r.u8(co + 0x10) if co else None)
print("Child types:", types)
