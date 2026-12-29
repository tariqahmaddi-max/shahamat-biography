#!/usr/bin/env python3
"""
build.py — assembles the single-file "super model" page.

Inputs : src/styles.css, src/app.js, src/shell.html,
         data/final-extracted.json  (data of the FINAL version)
         data/najibullah-rafi.json  (sourced additive profile)
         data/assets/*.jpg          (local images)
Outputs: index.html (self-contained), assets/svg/*.svg, assets/img/*.jpg,
         assets/super-model-icons.svg
"""
import base64, json, pathlib, re, shutil

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / "src"
MEM = ROOT / "data"
OUT = ROOT
SVGDIR = OUT / "assets" / "svg"
IMGDIR = OUT / "assets" / "img"
SVGDIR.mkdir(parents=True, exist_ok=True)
IMGDIR.mkdir(parents=True, exist_ok=True)

# ----------------------------------------------------------------- icons
ICONS = {
    "arrow":    '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
    "download": '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
    "package":  '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
    "check":    '<path d="M20 6 9 17l-5-5"/>',
    "plus":     '<path d="M12 5v14"/><path d="M5 12h14"/>',
    "quote":    '<path d="M10 7H7.2A3.2 3.2 0 0 0 4 10.2v.8a3.2 3.2 0 0 0 3.2 3.2H9v2.6A2.2 2.2 0 0 1 6.8 19"/><path d="M20 7h-2.8A3.2 3.2 0 0 0 14 10.2v.8a3.2 3.2 0 0 0 3.2 3.2H19v2.6A2.2 2.2 0 0 1 16.8 19"/>',
    "target":   '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    "users":    '<path d="M16 20v-1.6a4 4 0 0 0-4-4H6.5a4 4 0 0 0-4 4V20"/><circle cx="9.2" cy="8" r="3.6"/><path d="M17 4.4a3.6 3.6 0 0 1 0 7"/><path d="M21.5 20v-1.6a4 4 0 0 0-2.8-3.8"/>',
    "award":    '<circle cx="12" cy="8.5" r="5.5"/><path d="m8.4 13.6-1.6 7.4 5.2-2.9 5.2 2.9-1.6-7.4"/>',
    "hand":     '<path d="M8 13V5.6a1.6 1.6 0 0 1 3.2 0V12"/><path d="M11.2 11.4V4.6a1.6 1.6 0 0 1 3.2 0V12"/><path d="M14.4 11.4V6.6a1.6 1.6 0 0 1 3.2 0V14"/><path d="M17.6 12.4a1.6 1.6 0 0 1 3.2 0V16a6 6 0 0 1-6 6h-2.2A5.8 5.8 0 0 1 6.8 16.2v-3.4"/>',
    "cpu":      '<rect x="6" y="6" width="12" height="12" rx="2.4"/><rect x="9.6" y="9.6" width="4.8" height="4.8" rx="1"/><path d="M9.4 3v3M14.6 3v3M9.4 18v3M14.6 18v3M3 9.4h3M3 14.6h3M18 9.4h3M18 14.6h3"/>',
    "spark":    '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9Z"/><path d="M18.4 16.6l.4 1.4 1.4.4-1.4.4-.4 1.4-.4-1.4-1.4-.4 1.4-.4Z"/>',
    "layers":   '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
    "external": '<path d="M14 3h7v7"/><path d="M21 3 11 13"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
    "link":     '<path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/>',
    "calendar": '<rect x="3" y="5" width="18" height="16" rx="2.4"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    "shield":   '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
    "compass":  '<circle cx="12" cy="12" r="9"/><path d="m15.6 8.4-2.3 5.2-5.2 2.3 2.3-5.2 5.2-2.3Z"/>',
    "globe":    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c3 3.4 3 14.6 0 18-3-3.4-3-14.6 0-18Z"/>',
    "star":     '<path d="m12 3.4 2.6 5.9 6.4.6-4.9 4.2 1.5 6.3L12 17.3l-5.6 3.1 1.5-6.3-4.9-4.2 6.4-.6L12 3.4Z"/>',
    "bookmark": '<path d="M6.5 3.5h11v17l-5.5-3.8-5.5 3.8v-17Z"/>',
}

EMBLEMS = {
    # arch + gate + spark  →  from the trench to the workshop
    "emblem-shahamat": (
        '<circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".5"/>'
        '<path d="M19 47V30a13 13 0 0 1 26 0v17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
        '<path d="M25 47V31.5a7 7 0 0 1 14 0V47" fill="none" stroke="currentColor" stroke-width="1.3" opacity=".65" stroke-linecap="round"/>'
        '<path d="M12 47h40" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
        '<path d="M32 8.5v5M29.6 11h4.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>'
    ),
    # meridian globe + diamond  →  borders, regions, diplomacy
    "emblem-ammar": (
        '<circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".5"/>'
        '<circle cx="32" cy="32" r="17" fill="none" stroke="currentColor" stroke-width="2.2"/>'
        '<path d="M15 32h34" stroke="currentColor" stroke-width="1.3" opacity=".65" stroke-linecap="round"/>'
        '<path d="M32 15c8 7.5 8 26.5 0 34-8-7.5-8-26.5 0-34Z" fill="none" stroke="currentColor" stroke-width="1.3" opacity=".65" stroke-linejoin="round"/>'
        '<path d="m32 25.5 5 6.5-5 6.5-5-6.5 5-6.5Z" fill="currentColor" opacity=".9"/>'
    ),
    # scales + pillar → court/security administration
    "emblem-rafi": (
        '<circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".5"/>'
        '<path d="M32 15v33M23 48h18M27 20h10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'
        '<path d="M17 24h30M22 24l-6 12h12l-6-12ZM42 24l-6 12h12l-6-12Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'
        '<path d="M16 36c2.5 3 9.5 3 12 0M36 36c2.5 3 9.5 3 12 0" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'
    ),
}

STROKE = ('fill="none" stroke="{c}" stroke-width="1.7" stroke-linecap="round" '
          'stroke-linejoin="round"')
EMB_STROKE = ('fill="none" stroke="{c}" stroke-width="1.4" stroke-linecap="round" '
              'stroke-linejoin="round"')


def standalone(name, inner, viewbox="0 0 24 24", color="#0f1115"):
    tpl = STROKE if viewbox == "0 0 24 24" else EMB_STROKE
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s" %s>%s</svg>\n'
            % (viewbox, tpl.format(c=color), inner))


files = {}      # name -> data uri
for name, inner in ICONS.items():
    svg = standalone(name, inner)
    (SVGDIR / (name + ".svg")).write_text(svg, encoding="utf-8")
    files[name] = "data:image/svg+xml;base64," + base64.b64encode(svg.encode()).decode()

for name, inner in EMBLEMS.items():
    svg = standalone(name, inner, "0 0 64 64")
    (SVGDIR / (name + ".svg")).write_text(svg, encoding="utf-8")
    files[name] = "data:image/svg+xml;base64," + base64.b64encode(svg.encode()).decode()

# sprite with <symbol> for every asset
symbols = [('<symbol id="%s" viewBox="0 0 24 24">%s</symbol>' % (k, v)) for k, v in ICONS.items()]
symbols += [('<symbol id="%s" viewBox="0 0 64 64">%s</symbol>' % (k, v)) for k, v in EMBLEMS.items()]
sprite = ('<svg xmlns="http://www.w3.org/2000/svg" style="display:none" '
          'aria-hidden="true"><defs>%s</defs></svg>\n' % "".join(symbols))
(OUT / "assets" / "super-model-icons.svg").write_text(sprite, encoding="utf-8")
files["all-icons"] = ("data:image/svg+xml;base64,"
                      + base64.b64encode(sprite.encode()).decode())

# ----------------------------------------------------------------- data
site = json.loads((MEM / "final-extracted.json").read_text(encoding="utf-8"))
site.pop("images", None)          # images travel separately (IMGS)
rafi = json.loads((MEM / "najibullah-rafi.json").read_text(encoding="utf-8"))

def img_uri(fname):
    p = MEM / "assets" / fname
    shutil.copy2(p, IMGDIR / fname)
    return "data:image/jpeg;base64," + base64.b64encode(p.read_bytes()).decode()

IMGS = {
    "portrait": img_uri("portrait.jpg"),
    "chapter1": img_uri("chapter1.jpg"),
    "ammar":    img_uri("p__shir-ahmad-ammar-mohajer__portrait.jpg"),
    "rafi":     img_uri("najibullah-rafi.jpg"),
}

payload = (
    "window.SITE=" + json.dumps(site, ensure_ascii=False, separators=(",", ":")) + ";\n"
    "window.RAFI=" + json.dumps(rafi, ensure_ascii=False, separators=(",", ":")) + ";\n"
    "window.IMGS=" + json.dumps(IMGS, separators=(",", ":")) + ";\n"
    "window.ICONS=" + json.dumps({**ICONS, **EMBLEMS}, separators=(",", ":")) + ";\n"
    "window.ICON_FILES=" + json.dumps(files, separators=(",", ":")) + ";\n"
)

# ----------------------------------------------------------------- assemble
shell = (SRC / "shell.html").read_text(encoding="utf-8")
css = (SRC / "styles.css").read_text(encoding="utf-8")
js = (SRC / "app.js").read_text(encoding="utf-8")

html = (shell
        .replace("/*__CSS__*/", css)
        .replace("/*__DATA__*/", payload)
        .replace("/*__APP__*/", js))
(OUT / "index.html").write_text(html, encoding="utf-8")

kb = len(html.encode()) / 1024
print("built index.html  %.1f KB" % kb)
print("svg files: %d  (+sprite)" % (len(ICONS) + len(EMBLEMS)))
