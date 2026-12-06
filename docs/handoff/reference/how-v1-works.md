# How v1 works

Reference for the Cealla Atlas as of `Hiraethian/cealla@c6c64ee` (2026-11-30). It describes the
system you are replacing, not the docs for the new repo.

## File map

| File | Role | Written by |
| --- | --- | --- |
| `cealla-app.js` | The whole app: data normalisation, stat blocks, hex map, environment and adversary indexes, city view, router, full-page sizing. Namespace `window.CEALLA` | Hand-edited |
| `cealla-app.css` | All app styles, scoped under `.cea`. The "Gazette" design tokens are at the top | Hand-edited |
| `cealla-brand.css` | Optional brand layer: the CPP seal and divider. Loads after `cealla-app.css` | Hand-edited |
| `cealla-data.js` | Environments (`entries`) and adversaries. Sets `window.CEALLA_DATA` | The Forge, which rewrites the whole file on every publish |
| `cealla-cities.js` | Cities, districts and locales. Adds `window.CEALLA_DATA.cities` | The Forge's city side, which rewrites the whole file |
| `ceallaforge.html` | Authoring tool (data and cities). Publishes the two data files through the GitHub Contents API | Hand-edited |
| `cpp-logo.png`, `cpp-divider-white.png`, `cpp-texture-light.png` | Brand art used by `cealla-brand.css` | Designer assets |

Never hand-edit `cealla-data.js` or `cealla-cities.js` for content, because the next Forge
publish overwrites them. For the same reason, map settings (grid size, base image, hex
colours) live in `CONFIG` at the top of `cealla-app.js`.

## Hosting and deploy

- Files are served by GitHub Pages from `main`: `https://hiraethian.github.io/cealla/`.
- Squarespace holds only a small stub that loads those files (see `embed-stubs.html`).
  Merging to `main` changes the live site within about 10 minutes.
- Pages used: `/atlas` (full-page embed in the member area) and `/cities/ardenfell` (city-only
  embed).

## The embed

Load order: Leaflet 1.9.4 CSS, `cealla-app.css`, `cealla-brand.css`; then Leaflet JS,
`cealla-data.js`, `cealla-app.js`. The app mounts into `<div id="cealla-app">` and loads
`cealla-cities.js` from the same folder as its own script.

Mount options (data attributes on `#cealla-app`):

| Attribute | Meaning |
| --- | --- |
| `data-view` | Starting view: `map`, `env`, `adv` or `city` (default `map`) |
| `data-views` | Only mount these views (comma list). A single view hides the tab bar |
| `data-city` | The city the city view opens on (a City Forge slug) |
| `data-atlas` | Where links to views this embed doesn't carry should go (default `/atlas`) |
| `data-cities` | City data file URL, or `none` |
| `data-fullpage` | `"true"` = fill the screen under the site header |
| `data-offset` | Extra pixels to subtract in full-page mode |
| `data-header` | Selector for the site header to measure (default `header#header`) |

The Atlas page also has Page Header Code Injection that removes Squarespace section padding
and the footer so the app can fill the screen.

## Data flow

1. The publisher edits content in the Forge and clicks Publish.
2. The Forge commits `cealla-data.js` or `cealla-cities.js` to the configured branch through the
   GitHub Contents API. It uses a fine-grained token (Contents read/write on this one repo)
   kept in the browser's localStorage. A stale-draft guard refuses to overwrite a newer file.
   The default commit message is "Update Cealla data".
3. GitHub Pages republishes.
4. On the next page load, `core` in `cealla-app.js` normalises the data:
   - every record gets an `_id` (its slug, or a slug of its name)
   - adversary references are resolved
   - environments with `col`/`row` are placed on the hex grid
   - problems are logged to the console as `[Cealla]` warnings: duplicate slugs, two entries
     on one hex, entries outside the grid, unknown `kind`, and slug-shaped references that
     don't resolve

## Data fields (as the Forge writes them)

**Environment** (`entries[]`): `name` (required), `slug`, `kind`
(city/town/settlement/fangyskyll/litri/ruin/wild/sea), `col`/`row` (hex position; without
them the entry is index-only), `px`/`py` (symbol position in the 4961×3508 map art),
`link`, `tier` (1–4), `envType` (Event/Exploration/Social/Traversal), `flavor`,
`impulses`, `difficulty`, `adversaries`, `features[]` (`name`, `type`, `text`; inline `<b>`
allowed), `threat`.

**Adversary** (`adversaries[]`): `name` (required), `slug`, `tier`, `advType`
(Bruiser/Horde/Leader/Minion/Ranged/Skulk/Social/Solo/Standard/Support), `flavor`,
`motives`, `difficulty`, `thresholds` ("8/15"), `hp`, `stress`, `atk`,
`attack` (`name`, `range`, `damage`), `experience`, `location`, `features[]`.

**City** (`cities[]`): `name`, `slug`, `image`, `w`, `h`, `districts[]` (`name`, `slug`,
`link`), `pois[]` (`name`, `slug`, `x`, `y`, `district`, `locType`, `flavor`, `link`).

## Slugs and cross-references

- Every environment, adversary, city, district and locale has a slug. Slugs drive URLs and
  links, so treat them as permanent once published.
- An environment's `adversaries` field accepts either a comma-separated string of names (what
  the live data uses today) or an array of slugs. Each entry is matched by exact slug, then
  exact name, then a simple plural ("Tiyruuks" → "Tiyruuk"). Unmatched entries show as plain
  text.
- The "Appears in" list on an adversary is built in reverse from those matches.
- A city links to its environment when the slugs match, or when the environment's `link` is
  `/cities/<slug>`. District features match on the "District: Title" prefix of the
  environment's feature names (for example "Glasswork Hollow: Unrelenting Excellence").
- Lore links: an entry's own `link` wins; otherwise `linkBase + "/" + slug`.
- City locale links: the locale's own `link`, then its district's `link`, then a "Write-up
  pending" stub.

## Routes

`#/map/20.13` · `#/env/<slug>` · `#/adv/<slug>` · `#/city/<slug>` · `#/city/<slug>/<locale>`.
`?view=env/<slug>` does the same for Squarespace URL redirects, which can't carry a `#`. On a
city-only embed, a bare `#<locale-slug>` (the old city widget's link format) still opens that
locale.

## Code conventions in v1

- Plain browser JavaScript, no build step, no framework, no npm. Files are served exactly as
  committed.
- Each script is one IIFE: `(function (W, D) { "use strict"; ... })(window, document);`
- One global namespace, `window.CEALLA`. Data lives on `window.CEALLA_DATA`.
- All CSS is scoped under `.cea` with `cea-` class prefixes.
- Maps are built the first time their view is shown, because Leaflet can't measure a hidden
  container.

## Design tokens

**Public Atlas ("Gazette"), from `cealla-app.css`:** paper `#eae3d7`, paper-2 `#e1d8c8`,
paper-3 `#d6cbb6`, ink `#191517`, ink-2 `#3b3436`, ink-dim `#6e6562`, ochre `#896d1f`
(accent), ochre-2 `#a8892f`, red `#b3261e` (city pins). Headlines in Bebas Neue, body in
Courier New. `border-radius: 0` everywhere. Hard ink shadows with no blur (`3px 3px 0` on
buttons, `4px 4px 0` on stat boxes). Hairline 1px rules, with a 3px double rule under the
masthead.

**Forge (internal), from `ceallaforge.html`:** slate `#0e0d0b` / `#171512` / `#221f1a`, rule
`#37332b`, rune red `#d0453c`, amber `#cbbfa8`, bone ink `#f2ecdf`, ink-dim `#9b968b`. Square
corners.
