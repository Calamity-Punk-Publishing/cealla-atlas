# Cealla Atlas

The world map, environment index, adversary index and city maps for the Cealla setting,
embedded on [calamitypunkpublishing.com](https://www.calamitypunkpublishing.com) (`/atlas` and
`/cities/<slug>`). Stat blocks follow the Daggerheart rule set.

Content is written in the **Cealla Forge** (`ceallaforge.html`) and published straight into
this repo. The app is plain browser JavaScript with no build step: GitHub Pages serves the files
exactly as committed, and Squarespace loads them through a small pasted stub.

- Live files: `https://calamity-punk-publishing.github.io/cealla-atlas/`
- Forge: `https://calamity-punk-publishing.github.io/cealla-atlas/ceallaforge.html`

## Files

| File | What it is | Who changes it |
| --- | --- | --- |
| `cealla-app.js` | The whole app: data normalisation, stat blocks, hex map, indexes, city view, router | Pull requests |
| `cealla-app.css` | All app styles, scoped under `.cea` ("Gazette" look) | Pull requests |
| `cealla-brand.css` + `cpp-*.png` | Optional brand layer (seal, divider) | Pull requests |
| `cealla-data.js` | Environments and adversaries | **The Forge only** |
| `cealla-cities.js` | Cities, districts and locales | **The Forge only** |
| `ceallaforge.html` | The authoring tool | Pull requests |
| `dev/index.html` | Local test page | Pull requests |
| `docs/` | Handoff notes, architecture, Squarespace pastes | Pull requests |

Never hand-edit `cealla-data.js` or `cealla-cities.js`: the next Forge publish overwrites them.

## Try it locally

```sh
python3 -m http.server      # from the repo root
```

Open `http://localhost:8000/dev/` for the full Atlas, or
`http://localhost:8000/dev/?city=ardenfell` for a city-only embed. Watch the browser console for
`[Cealla]` warnings.

## Embedding on Squarespace

The code live on Squarespace since the 2026-12-05 switchover is in
`docs/squarespace/live-pastes.html`. The pre-switchover pastes are kept in
`docs/handoff/reference/embed-stubs.html` for rollback. The hidden test page pastes
(new code from a pinned commit via jsDelivr, live data) are in
`docs/squarespace/test-page-stubs.html`.

## More

- [docs/WORKFLOW.md](docs/WORKFLOW.md): how every change is proposed, tested, reviewed and merged
- [docs/DECISIONS.md](docs/DECISIONS.md): the decision log
- [docs/PUBLISHING.md](docs/PUBLISHING.md): adding a publisher, everyday Forge use, how merge on publish works
- [ARCHITECTURE.md](ARCHITECTURE.md): how the app is put together and what must stay compatible
- [CONTRIBUTING.md](CONTRIBUTING.md): branches, pull requests, testing
- [docs/handoff/START_HERE.md](docs/handoff/START_HERE.md): the handoff plan and switchover checklist
