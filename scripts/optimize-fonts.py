"""Losslessly package the existing fonts as WOFF2. Requires fonttools[woff]."""
from pathlib import Path
from hashlib import sha256
import json
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent.parent
destination = root / "public/fonts/optimized"
destination.mkdir(parents=True, exist_ok=True)
rules, manifest = [], []
for index, (family, weight) in enumerate([
    ("IBM Plex Sans", 400), ("IBM Plex Sans", 500), ("IBM Plex Sans", 600), ("IBM Plex Sans", 700),
    ("Space Grotesk", 500), ("Space Grotesk", 600), ("Space Grotesk", 700),
]):
    source = root / f"public/fonts/font-{index}.ttf"
    temporary = destination / f"font-{index}.woff2"
    font = TTFont(source, recalcTimestamp=False)
    glyphs = font.getGlyphOrder()
    font.flavor = "woff2"
    font.save(temporary)
    restored = TTFont(temporary)
    assert restored.getGlyphOrder() == glyphs, "Conversion changed glyph coverage"
    filename = f"font-{index}-{sha256(temporary.read_bytes()).hexdigest()[:12]}.woff2"
    temporary.replace(destination / filename)
    url = f"/fonts/optimized/{filename}"
    manifest.append({"family": family, "weight": weight, "url": url, "bytes": (destination / filename).stat().st_size})
    rules.append(f"@font-face{{font-family:'{family}';font-style:normal;font-weight:{weight};font-display:optional;src:url('{url}') format('woff2')}}")

(root / "public/fonts.css").write_text("\n".join(rules) + "\n", encoding="utf-8")
(root / "src/data/font-assets.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
print(f"Fonts: {sum((root / f'public/fonts/font-{i}.ttf').stat().st_size for i in range(7))} -> {sum(item['bytes'] for item in manifest)} bytes; all glyphs retained.")
