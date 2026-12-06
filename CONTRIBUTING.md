# Contributing

## Branches and pull requests

The review loop every change follows is in [docs/WORKFLOW.md](docs/WORKFLOW.md); record real
choices in [docs/DECISIONS.md](docs/DECISIONS.md).

- `main` is live: GitHub Pages serves it to the real site within about 10 minutes of a merge.
- Work on a branch (`fix/…`, `feat/…`, `docs/…`) and open a pull request for every code or style
  change. Squash-merge. Merged branches are deleted automatically.
- Each pull request says what changed, why, and **how to test it** (local and, for anything
  visible, on the hidden Squarespace test page).
- Commits Claude writes end with a `Co-Authored-By: Claude` line. Don't put Claude session links
  in commits or pull requests; the project lead keeps those in their own files.
- Refer to people by their GitHub handle (for example `Hiraethian`) or their role ("the project
  lead", "the previous maintainer"), never their personal name, in files, commits and pull requests.
- The Forge's data publishes (`cealla-data.js`, `cealla-cities.js`) are the one exception: they go
  straight to `main` (see [docs/PUBLISHING.md](docs/PUBLISHING.md)). Don't edit those files by hand.

## Testing a change

1. **Locally.** `python3 -m http.server` in the repo root, then `http://localhost:8000/dev/` (and
   `?city=ardenfell`). Check every tab, a deep link such as `#/adv/<slug>`, and the console.
2. **Inside Squarespace.** On the hidden `atlas-test` page, swap the commit SHA in both pastes for
   your branch's latest commit:
   `https://cdn.jsdelivr.net/gh/Calamity-Punk-Publishing/cealla-atlas@<full-sha>/cealla-app.js`.
   Pinning a full SHA avoids jsDelivr's branch cache.
3. **Data format changes** also need the Forge updated in the same pull request, plus a
   migration of the existing data, tested by loading the current live data into the Forge and
   publishing to a scratch branch.

## Code style (carried over from v1)

- Plain browser JavaScript and CSS. No build step, no framework, no npm runtime dependencies.
- Each script is one IIFE: `(function (W, D) { "use strict"; … })(window, document);`
- One global namespace, `window.CEALLA`. Data on `window.CEALLA_DATA`.
- All public CSS is scoped under `.cea` with `cea-` class prefixes.
- Escape anything from data with `esc()` unless it is deliberately rich text.
- Keep the compatibility rules in [ARCHITECTURE.md](ARCHITECTURE.md#contracts-from-start_here-do-not-break).
