"""Rebuild the self-hosted interface subset after Korean UI copy changes.

Usage: python3 scripts/build-font.py /path/to/NotoSansKR[wght].ttf
Requires fonttools[woff]; this is an asset-authoring tool, not a runtime/build dependency.
Source and redistribution license: public/fonts/README.md and OFL-NotoSansKR.txt.
"""
import argparse
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path)
parser.add_argument('--output', type=Path, help='Output WOFF2 path; defaults to the interface face')
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
texts = ''.join(p.read_text() for p in sorted((root / 'src').rglob('*.js')))
texts += (root / 'index.html').read_text()
characters = sorted({c for c in texts if ord(c) >= 32})
font = TTFont(args.source, recalcTimestamp=False)
options = subset.Options()
options.flavor = 'woff2'
options.recalc_timestamp = False
subsetter = subset.Subsetter(options=options)
subsetter.populate(text=''.join(characters))
subsetter.subset(font)
font.flavor = 'woff2'
target = args.output or root / 'public/fonts/ash-interface-variable.woff2'
font.save(target)
missing = {ord(c) for c in characters if '\uac00' <= c <= '\ud7a3'} - set(font.getBestCmap())
if missing:
    raise RuntimeError(f'Missing Hangul characters: {missing}')
print(f'{target.name}: {target.stat().st_size:,} bytes; {len(characters)} source characters; complete Hangul coverage')
