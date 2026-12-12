"""Builds nutrigotchi/index.html from the files in src/ and stamps sw.js with a new cache name.
Run: python3 nutrigotchi/source/build.py
The cache name comes from a hash of the built page, so every change reaches installed phones."""
import hashlib, pathlib, re
here = pathlib.Path(__file__).parent; root = here.parent; src = here / "src"
JS = ["sprites.js", "data.js", "themes.js", "lcd.js", "games.js", "app.js"]
page = (src / "index.html").read_text()
page = page.replace("/*CSS*/", (src / "style.css").read_text())
page = page.replace("/*JS*/", "\n".join((src / f).read_text() for f in JS))
(root / "index.html").write_text(page)
ver = hashlib.sha1(page.encode()).hexdigest()[:10]
sw = (here / "sw.template.js").read_text().replace("__VERSION__", ver)
(root / "sw.js").write_text(sw)
print(f"index.html {len(page)/1000:.0f} kB, cache nutrigotchi-{ver}")
