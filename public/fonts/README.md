# Ash & Amber interface fonts

The active interface uses **Ash Interface**, a self-hosted variable subset of
Noto Sans KR, with a 100–900 weight axis. The outpost title, character names,
controls and combat UI share this plain Korean-capable family. The delivered
WOFF2 is 69,076 bytes. Syllables added to the copy after it was cut are supplied by
**Ash Interface Extra** (below), so every Hangul syllable in the game sources is covered.
No font CDN or runtime external network dependency is used.

- Upstream: [Google Fonts / Noto Sans KR](https://github.com/google/fonts/tree/main/ofl/notosanskr).
- Source: `NotoSansKR[wght].ttf`, 10,414,588 bytes, Git blob `b386890ba945e1f39448a6b59f20c5d194f58808`.
- License: [SIL Open Font License 1.1](./OFL-NotoSansKR.txt), retained with the subset.
- Delivery: `ash-interface-variable.woff2`; CSS family alias `Ash Interface`.

`ash-interface-extra.woff2` (4.6 KB) holds only the missing syllables, joined from the static
Noto Sans KR Regular, Bold and Black weights into one 400-900 axis under the same OFL license.
After changing Korean UI copy, rebuild it; `scripts/font-hangul.txt` lists what both
files cover and a unit test fails when new copy uses anything else.

```sh
python3 scripts/build-font-extra.py /folder/with/NotoSansKR-static-ttf
```

The folder needs `NotoSansKR-Regular.ttf`, `-Bold.ttf` and `-Black.ttf`. Cut them from the
upstream variable source above, once each for weights 400, 700 and 900:

```sh
python3 -m fontTools.varLib.instancer 'NotoSansKR[wght].ttf' wght=700 -o NotoSansKR-Bold.ttf
```

Asset authoring requires Python `fonttools[woff]`; normal builds/play do not.
To recut the main face from the licensed upstream source:

```sh
python3 scripts/build-font.py '/path/to/NotoSansKR[wght].ttf'
```

The script reads the game's JavaScript and HTML, preserves deterministic
timestamps and checks complete source Hangul coverage.
