# Architecture

How the Cealla Atlas works today, and the contracts any rebuild has to keep. The v1 reference
this started from is `docs/handoff/reference/how-v1-works.md`.

## Moving parts

```
 Forge (ceallaforge.html) ──GitHub Contents API──► cealla-data.js / cealla-cities.js on main
                                                              │
                                                     GitHub Pages (~10 min)
                                                              │
 Squarespace page ─ stub ─► Leaflet ─► cealla-data.js ─► cealla-app.js ─► loads cealla-cities.js
                                                              │
                                                   mounts into <div id="cealla-app">
```

1. A publisher edits content in the Forge and publishes. Each publisher has their own
   fine-grained token, kept in their browser. The Forge rewrites the whole data file, but if
   someone else published since this draft was loaded it first does a three-way merge, entry by
   entry, and asks only about entries both people changed (`window.CeallaMerge`; see
   [docs/PUBLISHING.md](docs/PUBLISHING.md)).
2. GitHub Pages serves `main` from the repo root.
3. On page load `cealla-app.js` normalises the data, builds lookups and cross-references, and
   logs problems as `[Cealla]` console warnings.

## Inside `cealla-app.js`

One IIFE, one global namespace `window.CEALLA`. Sections, top to bottom:

| Section | Job |
| --- | --- |
| `CONFIG` | Map settings (grid size, base image, colours). Lives in code because the Forge rewrites the data file whole |
| `KINDS`, `ENV_TYPES`, `ADV_TYPES` | Vocabulary shared by every view |
| `core` | Assigns `_id`s, resolves adversary references (slug → name → simple plural), places entries on the hex grid, warns about duplicates, collisions, out-of-grid entries and unresolved slugs |
| `cities` | Reads `CEALLA_DATA.cities`, loads `cealla-cities.js` from the script's own folder (or `data-cities`), links cities to environments |
| `blocks` | The one Daggerheart stat-block renderer for environments and adversaries |
| `createIndex` | Builds both the environment and adversary indexes (search, filter chips, expand/collapse) |
| `createMapView` | Leaflet hex map over the 4961×3508 map art. Built the first time its tab is shown, because Leaflet can't measure a hidden container |
| `createCityView` | City art with locales grouped by district |
| router / mount | Hash routes, `?view=` redirects, tabs, full-page sizing under the site header |

## Contracts (from START_HERE, do not break)

1. **Data format.** `window.CEALLA_DATA = { linkBase, mapPage, adversaries, entries }`, plus
   `CEALLA_DATA.cities` from `cealla-cities.js`. A format change ships in the same pull request
   as the matching Forge change and a migration of the existing data.
2. **Routes.** `#/map/20.13`, `#/env/<slug>`, `#/adv/<slug>`, `#/city/<slug>`,
   `#/city/<slug>/<locale>`, `?view=env/<slug>`. Slugs are permanent once published.
3. **Mount.** `<div id="cealla-app">` and its `data-` options. Changing these means new
   Squarespace pastes at switchover.
4. **Look.** Public side: "Gazette" (cream paper, black ink, ochre accent, printer's red city
   pins, Bebas Neue and Courier New, square corners, hard offset shadows). Forge: dark punk
   palette. Tokens are at the top of `cealla-app.css` and the Forge's `:root`.

## Known fragile spots (v1 review)

- **Feature text is raw HTML.** `blocks.features` inserts `name`, `type` and `text` unescaped so
  inline `<b>` works. Any HTML typed in the Forge runs on the site. Only trusted publishers can
  write, but an allow-list sanitiser (`b`, `i`, `em`, `strong`, `br`) would be safer. The data also has
  mismatched tags such as `<b>…</B>`.
- **Adversary references are free text** ("Tiyruuks, Dire Wolves") matched by name and plural
  guessing. A rename silently breaks a link. The app already accepts slug arrays.
- **`linkBase` / `mapPage` drift.** `CONFIG.linkBase` defaults to `/lore/`, the data sets
  `/environments`, and the "Read the full entry" button no longer uses `linkBase` at all. The
  Forge's default `mapPage` is `/testhex`, and the live data has `/cities/ardenfell`. Neither
  value is clearly used by the app.
- **Stale Forge header.** The comment the Forge writes into `cealla-data.js` still mentions
  jsDelivr and `USER/REPO`.
- **External dependencies.** Leaflet comes from cdnjs without integrity hashes. The map art lives
  on the Squarespace CDN, so deleting it in Squarespace breaks the map.
- **Squarespace coupling.** Full-page mode measures `header#header` and the Atlas page injection
  relies on Squarespace 7.1 class names and CSS `:has()`. A template change can break the layout.
  The Atlas page injection also loads three Google fonts (Jost, Cinzel, Karla) the app never uses.
- **Hidden-page side effect.** The injection CSS hides every section without `#cealla-app`, which
  also hides empty sections in the editor. Add the Code Block before the injection.
- **One big file.** `cealla-app.js` is about 1,100 lines with no tests. Splitting it needs no build
  step if the stub loads several files or the app loads its own parts.
