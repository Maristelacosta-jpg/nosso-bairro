"""Generate the app's maskable PNG icons using only the Python standard library."""
import struct, zlib
from pathlib import Path
ROOT=Path(__file__).parent/'public'
BG=(20,91,77)
FG=(247,239,214)
HOUSE=[(.20,.48),(.50,.20),(.80,.48),(.80,.78),(.59,.78),(.59,.56),(.41,.56),(.41,.78),(.20,.78)]
def inside(x,y,poly):
    result=False
    j=len(poly)-1
    for i,(xi,yi) in enumerate(poly):
        xj,yj=poly[j]
        if (yi>y)!=(yj>y) and x < (xj-xi)*(y-yi)/(yj-yi)+xi:
            result=not result
        j=i
    return result
def chunk(name,data):
    return struct.pack('!I',len(data))+name+data+struct.pack('!I',zlib.crc32(name+data)&0xffffffff)
for size in (192,512):
    raw=bytearray()
    for y in range(size):
        raw.append(0)
        for x in range(size):
            coverage=sum(inside((x+dx)/size,(y+dy)/size,HOUSE) for dx in (.25,.75) for dy in (.25,.75))/4
            raw.extend(round(a+(b-a)*coverage) for a,b in zip(BG,FG))
    png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!2I5B',size,size,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(bytes(raw),9))+chunk(b'IEND',b'')
    (ROOT/f'icon-{size}.png').write_bytes(png)

