# SUPER MODEL — پروندهٔ دو شخصیت

A new, single-file, dependency-free page built from **the exact information of the
final version** of the Dari dossier site (2 personalities). Original project code is
untouched — this folder only *adds* a new build.

```
super-model/
├── index.html                 ← the deliverable (968 KB, self-contained)
├── build.py                   ← assembles index.html from src/ + memory/source data
├── data/                      ← portable JSON sources + four local images
├── src/
│   ├── shell.html             ← document shell with /*__CSS__*/ /*__DATA__*/ /*__APP__*/ slots
│   ├── styles.css             ← design system, two accent themes, responsive, print
│   └── app.js                 ← renderers (hero, glance, tabs, chapters, facts,
│                                 timeline, praise, numbers, quote, longform, events,
│                                 faq, sources, SVG kit), persona switcher, counters
└── assets/
    ├── svg/                   ← 21 icons + 2 emblems as real .svg files
    ├── super-model-icons.svg  ← sprite (all symbols, one file)
    └── img/                   ← the three photos from the final version (copied)
```

## The two personalities = two page modes
| | personality | theme | hash |
|---|---|---|---|
| 1 | الحاج مولوی غلام حیدر شهامت | gold | `#shahamat` |
| 2 | مولوی شیر احمد عمار مهاجر | jade | `#ammar` |

The switcher in the header swaps **content, portrait, accent palette, nav and
sections** (mode 2 has no chapters/facts/numbers/events/FAQ, but adds its own
5-part dossier) and writes the hash so a mode is linkable/reloadable.

## Downloadable SVGs
Three ways, all offline:
1. **Per asset** — every icon/emblem card has a `SVG` button (data-URI download,
   file named after the asset).
2. **All at once** — «دانلود همه (یک فایل اسپرایت)» saves
   `super-model-icons.svg` with every `<symbol>`.
   «فهرست نام فایل‌ها» copies the full filename list.
3. **From disk** — `assets/svg/*.svg` and `assets/super-model-icons.svg`.

Standalone files carry `stroke="#0f1115"`; the in-page icons use `currentColor`,
so they inherit the active accent.

> Note: the in-app preview renders pages inside a sandboxed iframe that can block
> `download` clicks. If a button does nothing there, open `index.html` in a normal
> browser tab, or grab the ready-made files in `assets/svg/`.

## Content fidelity
For the two original modes, nothing was invented or dropped. They were verified
against `data/final-extracted.json` (`site-data` of `index 4.html`, with images
stored separately). The third profile is stored in `data/najibullah-rafi.json`:

| block | expected | rendered |
|---|---|---|
| idCard / infobox | 8 / 4 | 8 / 4 |
| heroStats · marquee · bio paragraphs | 4 · 10 · 5 | 4 · 10 · 5 |
| visionTabs (mode 1) · sections (mode 2) | 4 · 5 | 4 · 5 |
| chapters · facts | 3 · 7 | 3 · 7 |
| timeline | 14 · 6 | 14 · 6 |
| praise · quotes | 9 · 2 | 9 · 2 |
| recordNumbers · miniRecords | 3 · 4 | 3 · 4 |
| events · faqs | 6 · 4 | 6 · 4 |
| sources | 22 · 6 | 22 · 6 |

## Rebuild
```bash
python3 build.py        # → index.html + assets/svg + assets/img + sprite
```
Edit `src/styles.css` / `src/app.js` / `src/shell.html` and re-run; the data comes
from `../memory/source/final-extracted.json`.

## Tech
No frameworks, no CDN, no fonts to fetch: pure HTML + CSS + ES5-safe JS,
`IntersectionObserver` counters/reveals, `prefers-reduced-motion` respected,
`role="tablist"` tabs, `details` FAQ, `aria-pressed` switcher, print stylesheet.
