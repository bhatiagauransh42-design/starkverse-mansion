"""
Shared GTA V PC (64-bit) RSC7 binary resource reader.
"""

import struct
import zlib
from pathlib import Path


def calc_rsc7_segment_size(flags: int) -> int:
    """Compute exact byte size of an RSC7 virtual (system) or physical (graphics) segment."""
    s0 = ((flags >> 27) & 0x1) << 0
    s1 = ((flags >> 26) & 0x1) << 1
    s2 = ((flags >> 25) & 0x1) << 2
    s3 = ((flags >> 24) & 0x1) << 3
    s4 = ((flags >> 17) & 0x7F) << 4
    s5 = ((flags >> 11) & 0x3F) << 5
    s6 = ((flags >> 7) & 0xF) << 6
    s7 = ((flags >> 5) & 0x3) << 7
    s8 = ((flags >> 4) & 0x1) << 8
    base = 0x200 << (flags & 0xF)
    return base * (s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7 + s8)


class Rsc7Reader:
    """Random-access reader over a decompressed GTA V RSC7 resource."""

    def __init__(self, path: str | Path):
        self.path = Path(path)
        raw = self.path.read_bytes()
        magic, self.version, self.sys_flags, self.gfx_flags = struct.unpack_from("<4sIII", raw, 0)
        if magic != b"RSC7":
            raise ValueError(f"{self.path}: invalid RSC7 magic {magic!r}")
        self.sys_size = calc_rsc7_segment_size(self.sys_flags)
        self.gfx_size = calc_rsc7_segment_size(self.gfx_flags)
        self.buf = zlib.decompress(raw[16:], -15)

    def resolve_ptr(self, ptr: int) -> int | None:
        """Resolve a 64-bit RSC7 tagged pointer into an absolute offset in self.buf."""
        if ptr == 0:
            return None
        seg = (ptr >> 28) & 0xF
        off = ptr & 0x0FFFFFFF
        if seg == 5:
            return off
        elif seg == 6:
            return self.sys_size + off
        return None

    def u8(self, off: int) -> int:
        return self.buf[off]

    def u16(self, off: int) -> int:
        return struct.unpack_from("<H", self.buf, off)[0]

    def u32(self, off: int) -> int:
        return struct.unpack_from("<I", self.buf, off)[0]

    def i32(self, off: int) -> int:
        return struct.unpack_from("<i", self.buf, off)[0]

    def u64(self, off: int) -> int:
        return struct.unpack_from("<Q", self.buf, off)[0]

    def f32(self, off: int) -> float:
        return struct.unpack_from("<f", self.buf, off)[0]

    def vec3(self, off: int) -> tuple[float, float, float]:
        return struct.unpack_from("<3f", self.buf, off)

    def vec4(self, off: int) -> tuple[float, float, float, float]:
        return struct.unpack_from("<4f", self.buf, off)

    def ptr(self, off: int) -> int | None:
        return self.resolve_ptr(self.u64(off))

    def cstr(self, off: int | None) -> str:
        if off is None or off < 0 or off >= len(self.buf):
            return ""
        end = self.buf.find(b"\x00", off)
        if end == -1:
            return self.buf[off:].decode("utf-8", errors="replace")
        return self.buf[off:end].decode("utf-8", errors="replace")

    def cstr_ptr(self, off: int) -> str:
        return self.cstr(self.ptr(off))
