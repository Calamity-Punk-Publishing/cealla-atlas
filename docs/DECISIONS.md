# Decision log

Choices made while running the Cealla Atlas, newest last. Each entry: what was decided, the
options considered, why, and what would make us revisit it. **In the lead's words** quotes the
project lead's own message (verbatim) where the decision was made; **Proposed by Claude** marks
a recommendation the lead accepted rather than a choice they raised. Add an entry whenever a PR
or a conversation settles a real choice.

---

## D1. A new public repo in the business's organization (2026-12-05)

**Decided:** move the Atlas from the previous maintainer's personal repo (`Hiraethian/cealla`) to
`Calamity-Punk-Publishing/cealla-atlas`, public.
**Options:** keep the personal repo; a private org repo.
**Why:** the business should own its site code. Public because GitHub Pages and branch rules need
a paid plan for private org repos.
**Revisit if:** the org moves to GitHub Team and wants the repo private.

> In the lead's words: "I need to make a repo within the org to then take this import correct?"

## D2. The Forge publishes straight to `main` (2026-12-05)

**Decided:** content publishes from the Forge commit directly to `main`; code changes go through
pull requests.
**Options:** the Forge publishes to a branch and someone opens a PR after each publish.
**Why:** writers shouldn't need to know about PRs to publish an environment. The Forge's own
checks and merge-on-publish (D5) cover the main risks.
**Revisit if:** content needs an editorial sign-off before it goes live. Switching is just the
Forge's **Branch** field, no code change.

> In the lead's words: "For the forge requests can I have him open a branch later if I want? If so Keep it how it is currently, but put a pin in that for later."

## D3. One publisher first, then several (2026-12-05)

**Decided:** start by treating the Forge as a one-person tool, get the switchover done, then make
it safe for several publishers the same day.
**Why:** the switchover was the priority; once the second publisher and the project lead both needed to
publish, the overwrite risk became real and was fixed before either published (PR #3).

> In the lead's words: "Lets assume it's a 1 person interface for now and get everything else in order first." Later: "We will both be doing that and will need to optimize our data flow on how we can both interact with supplying data without it overwritting itself."

## D4. Switch the code before the data (2026-12-05)

**Decided:** point the live Squarespace pages at the new repo's code first while still reading
the old repo's data, then switch the data in a second step while the previous maintainer was available.
**Options:** one big switchover with the previous maintainer present.
**Why:** the code was already proven on `atlas-test` with 0 errors, the step was reversible, and
it shrank the part that needed the previous maintainer to two addresses per page. Both steps were checked after
saving (0 warnings).

> In the lead's words: chose **"Switch code now, data later"** on Claude's decision card.

## D5. "Merge on publish" for several publishers (2026-12-05)

**Decided:** a three-way merge inside the Forge, entry by entry, asking only about entries both
people changed (PR #3).
**Options:** a branch and PR per publisher; one data file per entry; a real database.
**Why:** the data is one big file, so per-person PRs would always clash. One file per entry or a
database work too but change the data format and are a much bigger rebuild.
**Revisit if:** many people edit at the same time, or clashes become common.

> In the lead's words: "How can we create a workflow or system that allows everyone within Calamity punk Publishing to use the Caella forge tool without us overwriting or causing conflcits?" Then: "Let's complete our PRs."

## D6. Adversary references stored as slugs (2026-12-05)

**Decided:** the Forge saves an environment's adversaries as slugs; the editor still shows names
(PR #2).
**Why:** a name can change, a slug is the permanent ID used in links, so renames can't break
links. The app already read both forms, so no app change was needed.

**Proposed by Claude:** a technical fix found while checking the data; accepted with PR #2 when the lead said "Let's complete our PRs."

## D7. Every change goes through the review loop (2026-12-05)

**Decided:** all code and Squarespace changes follow [WORKFLOW.md](WORKFLOW.md). Claude writes
the PR description (what changed, what this teaches, review, how to test). The lead confirms
their quoted decisions and runs their checks, then posts that sign-off as their review on
GitHub (review format updated by D10). The thread conversation is never copied onto a PR. Merge only on the lead's
go-ahead.
**Why:** the project lead is growing their technical skills and wants a visible record of real
reviews, not changes that just appear.

> In the lead's words: "I don't know how to code, but I still want to grow my technical skills. Can we develop a work flow system for bullet 2 for all actions I take going forward within this project?" Then: "Let's set i up so I can do most of it in claude, and if I have to copy and paste it to make sure my name is on the final review that's fine." And, on PR comments: "I don't want those comments" Then: "all in a template that I am prompted to fill out like a worksheet. This way when we make changes to the code I can explain what I am trying to accomplish and why, and more importantly I can cite with quotes exactly how I was thinking at the time." Then: "Scrap the worksheet"

## D8. Protect `main` with a ruleset (2026-12-05, set up 2026-12-06)

**Decided:** a branch ruleset on `main`: require a pull request (0 approvals, see below), block
force pushes, restrict deletion. Bypass list: the **Forge publishers** team.
**Why 0 approvals:** PRs are opened under the project lead's account, and GitHub doesn't let
anyone approve their own PR. The review is still required by D7, recorded as the lead's own review
with a "Decision: Approved" line.
**Why a team:** Forge publishes are direct commits to `main`; publishers must be on the bypass
list. A team means adding a publisher is one click, no ruleset edit.
**Set up:** ruleset "Protect Main" (Settings → Rules → Rulesets), active on the default branch.
Bypass: the **Forge publishers** team (the lead and the second publisher), always allowed.

> In the lead's words: the "bullet 2" request quoted under D7. Asked about approvals: "What is the value of typing approved?"

## D9. Drop `linkBase` and `mapPage` from the data format (2026-12-06)

**Decided:** the Forge stops writing `linkBase` and `mapPage` into `cealla-data.js`, and the app
stops reading them (PR #9).
**Options:** keep writing them unused so the format never changes; hide them in the Forge only.
**Why:** the Atlas builds every link itself, so both values did nothing and only misled writers
(the Forge's default still pointed at the old `/testhex` test page). Data files that still carry
them load fine. The first Forge publish after the merge is the migration: it rewrites the file
without them.

> In the lead's words: "Lets clean this up as much as we can. Make sure it continues to work smoothly, and that as of tomorrow when production starts again the tool, and it's connectivity to the repo is un interrupted."

## D10. Reviews quote real decisions and checks, not new questions (2026-12-06)

**Decided:** each PR description has a short "How we got here" catch-up instead of review
questions: what prompted it, and what the project lead and Claude each contributed, written in a
professional tone. Claude posts the review in the
thread in two parts. **Decisions:** what the lead said when each choice came up during development, quoted word
for word. **Checks:** concrete things the lead tests themselves. A choice that never came up is
asked neutrally, with no recommendation in the question. The lead's pasted comment is the only
review on GitHub. Template and [WORKFLOW.md](WORKFLOW.md) updated.
**Why:** questions written after the fact read as leading and only collect a "yes". Quoting the
moment a decision was made is the honest record of how the lead was thinking.

> In the lead's words: "We need to work on how questions are acquired for these PR checklists. I ideally want questions I've answered during our development and stuff I can sign off on on testing these feel leaded questions" Then: "don't put the questions for PR in the PR" Then: "I am not rejecting a review section. I just want a simple catch up on what we did, and how I helped." Then: "can we write this so it sounds more professional", "I also want our contribution not just mine." and "How we got to our goals."

## D11. Pin Leaflet with integrity hashes; map art stays in Squarespace (2026-12-06)

**Decided:** every Leaflet tag carries a Subresource Integrity hash (PR #11). The map art stays in
the site's own Squarespace media.
**Why:** Leaflet is the only code on the Atlas served from a server we don't control. With the
hash, a tampered copy fails to load instead of running on the site. The map art is already on our
own host, which serves it optimized, so moving it would add size to the repo for no safety gain.

> In the lead's words: "explain to me the map change and why it's meaningful?" Then: "Sounds good" and "Great change thank you Claude." In the review: "Asked about security and its benefits. Okayed it."
