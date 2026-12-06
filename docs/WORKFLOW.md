# How changes are made (the review loop)

Every change to this repo, and every change to the Atlas pages on Squarespace, goes through the
same loop. The project lead decides and reviews; Claude writes the code and explains it.

**The goal:** for every change, the lead can explain what they were trying to accomplish and why,
and can quote, in their own words, how they were thinking at the time. Those words live in the
lead's own review on each PR.

## Two halves of every PR

- **The PR description**, written by Claude from the [template](../.github/pull_request_template.md).
- **Your review**, your own sign-off on your decisions and checks, posted under your name.

### What a good PR description has

- **What changed:** plain language. What is different, and where (repo, live site, Forge).
- **What this teaches:** the idea behind the change and which part of the system it touches.
- **How we got here:** a short, professional account of how we reached the goal, not questions.
  The goal in one line, then what each of us contributed: the project lead (what they asked for, decided and tested) and
  Claude (what it found, built, tested and recommended).
- **How to test:** numbered steps anyone could follow, and what you should see if it works.

Clear and easy to follow comes before short. Small changes get one teaching line.

## The loop

1. **Ask.** Describe what you want in the project thread. Plain language is fine.
2. **Claude opens the PR** with the sections above filled in.
3. **Claude posts the review in the thread, in two parts.** Both are drawn from what actually
   happened, never questions written to get a "yes", and they match "How we got here":
   - **Decisions:** what you said when each choice came up during development, quoted word for
     word. If a choice never came up, Claude asks it neutrally, with no recommendation in the
     question.
   - **Checks:** concrete things you test yourself, and what you should see.
4. **You confirm or correct them in your own words,** run your checks, and give your decision
   (Approved or Changes requested). Ask anything along the way.
5. **Claude fixes anything you asked for,** then puts your words, unedited, in a box ready to
   paste, with the **Files changed** link.
6. **You post it on GitHub:** **Review changes** (top right) → **Comment** → paste →
   **Submit review**. It's now on the record under your name.
   - Why **Comment** and not **Approve**: GitHub doesn't let you approve a PR opened under your
     own account, and Claude's PRs are opened as you. Your decision line stands in for it.
7. **You merge:** **Conversation** tab → **Squash and merge** → **Confirm** (or say "merge" in
   the thread). Claude never merges without your go-ahead.
8. **Decisions get logged** in [DECISIONS.md](DECISIONS.md), with your own words.

**What stays private:** the conversation in the thread is never copied onto a PR. The only words of
yours on GitHub are the review you paste yourself and the quotes in the decision log. Claude session links stay in your own files.

## Squarespace changes

Claude says exactly which page and which lines will change, waits for your yes, makes the change,
checks the page, and records the new code in `docs/squarespace/live-pastes.html` in a PR, which
goes through the same loop.

## What's exempt

Content publishing from the Forge (`cealla-data.js`, `cealla-cities.js`) goes straight to `main`
so writers aren't slowed down. See [PUBLISHING.md](PUBLISHING.md) and decision D2.

## Protecting `main`

A ruleset on `main` requires a pull request for every change, and blocks force pushes and
deletion. The **Forge publishers** team is on its bypass list so Forge publishing keeps working.
It's set up as "Protect Main" under Settings → Rules → Rulesets; see decision D8. To let someone
publish, add them to the team ([PUBLISHING.md](PUBLISHING.md)).
