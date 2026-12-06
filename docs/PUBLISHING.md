# Publishing with the Cealla Forge

How Calamity Punk Publishing writes Atlas content, for everyone who publishes. Set up and tested
with two publishers on 2026-12-05.

**Forge address:** https://calamity-punk-publishing.github.io/cealla-atlas/ceallaforge.html

Changes you publish appear on `/atlas` and the city pages within about 10 minutes (GitHub Pages
cache).

## Adding a new publisher

**An organization owner does:**

1. Invite them to the organization: https://github.com/orgs/Calamity-Punk-Publishing/people →
   **Invite member** → their GitHub username → role **Member**. They must be a *member*: GitHub
   only lets members pick the organization as a token's owner.
2. Give them the repo: https://github.com/Calamity-Punk-Publishing/cealla-atlas/settings/access →
   **Add people** → **Write**.
3. Add them to the **Forge publishers** team:
   https://github.com/orgs/Calamity-Punk-Publishing/teams/forge-publishers/members →
   **Add a member**. `main` is protected (decision D8); only this team may publish to it directly.
4. If their token shows as pending: organization **Settings** → **Personal access tokens** →
   **Pending requests** → approve.

**The new publisher does:**

1. Accepts the invite (email, or github.com/notifications).
2. Creates their **own** token: profile picture → **Settings** → **Developer settings** →
   **Fine-grained tokens** → **Generate new token**.
   - Token name: anything, e.g. `Cealla Forge`
   - Resource owner: `Calamity-Punk-Publishing`
   - Expiration: 90 days is a good default
   - Repository access: **Only select repositories** → `cealla-atlas`
   - Permissions: **Contents → Read and write** (Metadata read-only is added automatically).
     Nothing else.
   - Copy the token right away; GitHub shows it once. Never paste it in chat or share it.
3. Opens the Forge → **Publish** tab: Owner `Calamity-Punk-Publishing`, Repository
   `cealla-atlas`, Branch `main`, pastes the token. On their own computer they can tick
   **Remember the token on this device**.
4. **Test the connection**, then **Load the live file** in both the World data and Cities columns.

One token per person: the commit history then shows who published what, and one person's token
can be revoked without affecting anyone else.

## Everyday use

1. Open the Forge and click **Load the live file** (both columns) before you start.
2. Edit.
3. **Publish**. Publish small batches rather than saving everything up.

## When two people publish: merge on publish

Publishing writes the whole data file, so the Forge protects against overwriting each other. When
you click **Publish** and someone else has published since you loaded:

- The Forge fetches their version and does a **three-way merge**: the version you loaded, your
  draft, and the live file, **entry by entry** (matched by slug). Cities merge city by city.
- Entries only you changed keep your version. Entries only they changed take theirs. Entries
  added or deleted on either side carry over.
- **Only an entry you both changed** asks: *OK = keep yours, Cancel = keep theirs*. The prompt
  names the fields that differ, and covers "you edited it, they deleted it".
- A summary follows. **OK** publishes the combined file; **Cancel** keeps the merged draft in the
  editor so you can check it first.
- If two people click Publish at the same instant, the second is stopped, not overwritten:
  click **Publish** again to merge.
- Your draft remembers which version it started from, even after closing the browser, so a draft
  picked up days later still merges correctly.

Code: `window.CeallaMerge` at the top of `ceallaforge.html` (`merge3`, `resolve`, `finish`). See
pull request #3 for the full explanation and test cases.

## Troubleshooting

| Message or symptom | What to do |
| --- | --- |
| "401 … token was rejected" | Token expired or copied wrong. Make a new one (above) |
| "403 … lacks Contents write" | The token is missing **Contents: Read and write**, or it's still pending approval |
| "404 … no such repository" | Owner/Repository typed wrong, or the token doesn't include `cealla-atlas` |
| "this draft doesn't know which version it started from" | The draft came from a paste or file import. Cancel, **Load the live file**, redo the edits |
| Published, but the site hasn't changed | Wait 10 minutes, then hard-refresh the page |
| "Blocked by the protection on main" (or "Repository rule violations") | They aren't in the **Forge publishers** team. An owner adds them (step 3 above) |
| The Forge is empty | Drafts are stored per browser and per web address. **Load the live file** |

## Removing a publisher

They revoke their token, and an owner removes them from the **Forge publishers** team (or from
the organization). Nothing else changes.
