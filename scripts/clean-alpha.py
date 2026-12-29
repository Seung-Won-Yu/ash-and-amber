"""Settle the faint alpha noise of painted WebP art, and leave its colours alone.

Generated paintings come with "empty" areas at alpha 1-8 and "solid" bodies at
247-254. Nobody sees the difference, but the noise is close to half of each
file. Only the alpha chunk is packed again; the colour chunk stays byte for
byte, so running this never adds another round of compression loss.

    python3 scripts/clean-alpha.py public/art/new-picture-v1.webp ...

Needs Pillow (pip install pillow) and cwebp (brew install webp).
"""
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

CLEAR, SOLID = 8, 247


def chunks(data):
    at, found = 12, []
    while at < len(data):
        size = struct.unpack('<I', data[at + 4:at + 8])[0]
        found.append((data[at:at + 4], data[at + 8:at + 8 + size]))
        at += 8 + size + (size & 1)
    return found


def pack(parts):
    body = b'WEBP' + b''.join(name + struct.pack('<I', len(part)) + part + b'\0' * (len(part) & 1) for name, part in parts)
    return b'RIFF' + struct.pack('<I', len(body)) + body


def clean(path):
    data = path.read_bytes()
    parts = chunks(data)
    if b'ALPH' not in dict(parts):
        return len(data), len(data)
    alpha = Image.open(path).convert('RGBA').getchannel('A')
    alpha = alpha.point([0 if a <= CLEAR else 255 if a >= SOLID else a for a in range(256)])
    black = Image.new('L', alpha.size, 0)
    with tempfile.TemporaryDirectory() as folder:
        flat, packed = Path(folder, 'alpha.png'), Path(folder, 'alpha.webp')
        Image.merge('RGBA', (black, black, black, alpha)).save(flat)
        subprocess.run(['cwebp', '-quiet', '-m', '6', '-alpha_q', '100', '-alpha_filter', 'fast', str(flat), '-o', str(packed)], check=True)
        lighter = dict(chunks(packed.read_bytes()))[b'ALPH']
    result = pack([(name, lighter if name == b'ALPH' else part) for name, part in parts])
    if len(result) < len(data):
        path.write_bytes(result)
    return len(data), min(len(data), len(result))


if __name__ == '__main__':
    for name in sys.argv[1:]:
        before, after = clean(Path(name))
        print(f'{Path(name).name}: {before // 1024}KB -> {after // 1024}KB')
