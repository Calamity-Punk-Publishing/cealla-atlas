# Cealla Atlas — Rebuild Handoff

Prepared 2026-12-05 for the new project lead. The previous maintainer is handing over the Cealla Atlas: the
world map, environment index, adversary index and city maps embedded on
calamitypunkpublishing.com. You lead the rebuild in a new repository in the business's
GitHub organization. Start fresh with your own history, documentation and pull request
conventions.

The current site keeps running from the old repo (`Hiraethian/cealla`) until you switch it
over. Nothing breaks while you work.

---

## What's in this zip

| Path | What it is |
| --- | --- |
| `START_HERE.md` | This file: the rules, the steps and the switchover checklist |
| `baseline/` | Every file in `Hiraethian/cealla` at commit `c6c64ee` (2026-11-30, "Merge pull request #8 from Hiraethian/red-pins"). This is exactly what the live site runs today |
| `reference/how-v1-works.md` | How the current version works: file map, data flow, slugs, routes, embed options |
| `reference/embed-stubs.html` | The code currently pasted into Squarespace (Atlas page and city pages) |

The old Ardenfell city widget, replaced on 2026-11-30, is backed up in the previous maintainer's Claude Project
if a rollback is ever needed. You shouldn't need it.

---

## The only hard rules: what must stay compatible

Everything not listed here is yours to redo: file layout, code style, CSS architecture,
tooling, docs.

1. **The data format the Forge writes.** `cealla-data.js` sets
   `window.CEALLA_DATA = { linkBase, mapPage, adversaries: [...], entries: [...] }`, and
   `cealla-cities.js` adds `window.CEALLA_DATA.cities`. The previous maintainer writes all game content in
   the Forge (`ceallaforge.html`). If you change the format, change the Forge in the same
   pull request and migrate the existing data, so their publishing keeps working.
2. **Slugs and links.** `#/map/20.13`, `#/env/<slug>`, `#/adv/<slug>`, `#/city/<slug>`,
   `#/city/<slug>/<locale>`, and `?view=env/<slug>` for redirects. People share these, and
   Squarespace redirects rely on `?view=`.
3. **How the app attaches to the page.** `<div id="cealla-app">` and its `data-` options (see
   `reference/how-v1-works.md`). If you change this, you replace the Squarespace pastes at
   switchover, which is fine as long as you plan for it.
4. **The look has to sit inside the site.** The public Atlas uses the "Gazette" newspaper
   style: cream paper, black ink, an ochre accent, printer's red for city pins, Bebas Neue
   headlines, Courier New body text, square corners and hard offset shadows. The Forge is an
   internal tool with a dark punk palette (slate, rune red, amber, bone). Evolve either one
   freely, but the public side has to look at home on the site.

---

## Step 1 — Set up the repo (about 30 minutes)

1. Create the repo in the business's GitHub organization. Make it **public**: on GitHub's
   free organization plan, GitHub Pages and branch rulesets need a public repo. A private repo
   needs GitHub Team.
2. Unzip this file. Copy the **contents** of `baseline/` to the repo root. Copy
   `START_HERE.md` and the `reference/` folder into `docs/handoff/`. Commit with the message
   `Import v1 baseline from Hiraethian/cealla@c6c64ee` and tag it `v1-import`. Putting the
   handoff docs in the repo means every Claude session can read them.
3. Go to **Settings → Pages**, choose Deploy from a branch, `main`, `/ (root)`. Wait a minute,
   then open `https://<org>.github.io/<repo>/cealla-app.js` and confirm it loads.
4. Make sure the Claude GitHub App has access to the new repo (on GitHub: Settings → Applications
   → Claude → Repository access).
5. The pull request setup is your call. A reasonable start: a ruleset on `main` that requires a
   pull request and blocks force pushes and deletions, squash merges only, and automatic
   deletion of merged branches.
   **Decide this before switchover:** the Forge publishes straight to `main` through the GitHub
   API. A "require a pull request" rule blocks that unless the person publishing is on the
   ruleset's bypass list. The alternative is to set the Forge's Branch field to a working
   branch and open a pull request after each publish.

## Step 2 — Rebuild (your pace)

- **Test locally.** Add a `dev/index.html` that copies the embed from
  `reference/embed-stubs.html` with relative file paths. Run `python3 -m http.server` in the
  repo root and open `http://localhost:8000/dev/`.
- **Test inside Squarespace.** Create one hidden page: put it in the Not Linked section and
  put it behind the member area or a password. Paste the stubs from
  `reference/embed-stubs.html` and change the file addresses to your repo. To test a branch
  before merging, load its exact commit through jsDelivr:
  `https://cdn.jsdelivr.net/gh/<org>/<repo>@<commit-sha>/cealla-app.js`. Pinning a commit SHA
  avoids jsDelivr's branch cache.
- **Don't edit the data files in your repo during the rebuild.** The previous maintainer keeps publishing
  content to the old repo until switchover, and you copy the latest data across then. Your
  hidden test page can load your app with live data straight from the old site:
  `https://hiraethian.github.io/cealla/cealla-data.js` and `.../cealla-cities.js`.
- **Open items carried over from v1.** These make good first issues:
  - Adversary references in environments are free text ("Tiyruuks, Dire Wolves"). The app
    already accepts slug arrays. Move the Forge and the data to slugs.
  - The header comment the Forge writes into `cealla-data.js` is stale. It mentions jsDelivr
    and `USER/REPO`, and `mapPage` should be checked against the live site.
  - The retired World Map, Adversaries and Environments pages should redirect to the Atlas,
    using Squarespace → Developer Tools → URL Mappings with `/atlas?view=adv` and
    `/atlas?view=env`.
  - Confirm the Atlas sits inside the Calamity Punks member area, and decide whether city
    pages stay public.
  - Ardenfell moved to the unified city view on 2026-11-30. Check its styling and links on the
    live page.

## Step 3 — Switchover (about an hour, together with the previous maintainer)

1. **The previous maintainer stops publishing** from the Forge.
2. **Copy the latest data.** Take `cealla-data.js` and `cealla-cities.js` from the current
   `main` of `https://github.com/Hiraethian/cealla` into your repo. Merge the pull request, and
   confirm your Pages address serves the new files.
3. **Re-point the Forge.** Open the Forge from **your** Pages address
   (`https://<org>.github.io/<repo>/ceallaforge.html`). Its saved settings and token live in
   the browser per website, so nothing carries over from the old address. Set Owner, Repo and
   Branch. Create a new fine-grained token with Resource owner = the org, Only select
   repositories = this repo, and Repository permissions → Contents: Read and write, nothing
   else. The previous maintainer then revokes their old token on GitHub.
4. **Swap the addresses in Squarespace.** This needs the Administrator role. Replace
   `https://hiraethian.github.io/cealla/` with your Pages address in:
   - Atlas page → gear → Advanced → Page Header Code Injection (2 stylesheet links)
   - the Atlas page's Code Block (2 script tags)
   - each city page's Code Block (2 stylesheet links and 2 script tags)

   If you changed file names or the mount, paste your new stubs instead.
5. **Test** in a private window, logged in as a member: every tab, a city page, one deep link
   (for example `/atlas#/adv/<slug>`), and the browser console. Allow about 10 minutes for the
   GitHub Pages cache.
6. **Rollback** if needed: paste the old addresses back. The old repo is still serving.
7. **The previous maintainer resumes publishing** from the Forge at your address.

## Step 4 — After switchover (previous maintainer)

- Leave `Hiraethian/cealla` untouched for about **two weeks**. It's your rollback.
- Then **archive** it rather than deleting it (Settings → Archive this repository). It becomes
  read-only but keeps the history. Delete it later only if you want it gone; nothing will
  depend on it.
- Archive `Hiraethian/cealla-data` too, after confirming nothing loads from it.

---

## Kickoff prompt for Claude

After Step 1, start a Claude Code session on the new repo and paste:

> This repo is the Cealla Atlas, the map and index app embedded on our Squarespace site. I'm
> leading a rebuild. First read `docs/handoff/START_HERE.md` and
> `docs/handoff/how-v1-works.md`. Then, before changing any code:
> 1. Summarise how v1 works and anything that looks fragile.
> 2. Propose a rebuild plan as a list of GitHub issues that respects the four compatibility
>    rules in START_HERE.
> 3. Draft README.md, ARCHITECTURE.md and CONTRIBUTING.md for the new repo.
>
> Work on branches and open a pull request for each change, with a clear description of what
> changed and how to test it.
