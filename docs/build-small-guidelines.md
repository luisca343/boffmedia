# Build small: guidelines against overengineering

Written 2026-12-07 after the MewTube + MewTwitch scope audit
(`docs/audits/2026-12-07-mew-media-scope-audit.md`). Addressed to agents —
Claude and the Janus SDD orchestrator and its subagents — on SDD cycles and
direct requests alike. "You" is the agent; "the owner" is the person who
approves.

## The rule

**Plan the whole thing once. Build and ship it in slices.** Each slice is the
smallest complete version of its part: the fewest pieces that let a player
finish a task from start to finish, with real data, in the real app.

"Complete" means no fake controls and no dead ends. It does not mean every feature.

**Nothing gets built for later.** If no player uses it the day it ships, it is
not in the plan.

## 1. Justify before you add

A subsystem is anything that adds a **new kind of thing to run or keep**: a
table, a column family, a cron or scheduled job, a socket event family, stored
third-party credentials, a cache, a queue, a new route family, a UI kit or
showcase, an error-code family, a new package or dependency.

Each one gets two lines in the plan, written **before** any code:

- **Used by:** the player or owner action that needs it on the day it ships.
- **Why not existing:** what already exists (an existing table, notifications,
  moderation, sockets, /perfil links, a provider embed, a plain link) and why
  it is not enough.

No two lines, no subsystem. "We might need it", "for future phases" and "to be
safe" are not answers. Tables and crons are the ones that go wrong most: a
table needs a screen that reads it in the same slice; a cron needs a player
who sees its result and a kill switch.

The owner approves the plan, which names every subsystem. Anything not named
there is not approved.

## 2. Reuse before you build

- Use the platform's pieces first: RotomNav bell, the moderation registry,
  the socket gateway, /perfil linked accounts, existing kits.
- Use the provider's own feature before reimplementing it: the YouTube or Twitch
  embed, a share link with a timestamp, "open on Twitch".
- A new component goes inline in the screen that needs it. Promote it to a kit
  or showcase on its **second** real use, not before.

## 3. Plan everything, with limits

The spec covers the whole feature in one pass, so the owner sees and decides
the full scope up front. A full plan is where scope grows unnoticed, so it has
these limits:

- **Every item names the player need it serves.** An item that serves no
  player task is cut, however cheap it looks.
- **An Out list.** What was considered and rejected stays listed, so it is
  not proposed again. Out stays out until evidence says otherwise.
- **A cutting pass before approval.** For each item ask: can the player
  still finish the task without it? If yes, it goes to Out.
- **Slices.** Cut the plan into slices that each ship on their own. Slice 1 is
  the core task from start to finish; later slices add to it. Each slice lists
  its tasks, files, subsystems and checks.

The plan is a map, not a promise. After each slice, re-read the remaining
slices against what was learned: they can be cut, shrunk or reordered freely,
but they grow only with the owner's approval.

In Janus terms: `spec` holds the whole plan, the Out list and the subsystem
lines; `tasks` is grouped by slice; `apply` and `verify` run one slice at a
time; the gatekeeper rejects an artifact that adds a subsystem without its two
lines. The wiring is Janus §3.2 (the managed block in `CLAUDE.md`) plus "Janus additions for this repo".

## 4. Stop after every slice

When a slice is applied and verified, **stop and ask the owner** what to do
next. Offer:

- commit and continue to the next slice;
- continue without committing;
- commit and stop;
- change the remaining plan.

Never start the next slice without an answer, in interactive and automatic
mode alike. Never commit or push without being told to. Never leave more than
one slice uncommitted without saying so in the question.

The question leads with what a player can now do (section 10), then names the
next slice in one line.

## 5. Preserve what works

- Change working screens as deltas, never as rewrites.
- A redesign keeps routes, URLs and behaviour that players already use unless
  the owner asks otherwise.
- Do not refactor neighbouring code "while you are here". Note it and propose
  it as its own task.

## 6. Defaults that cannot hurt

- Anything that notifies players or calls an upstream on a schedule ships with
  a kill switch and starts small (one audience, then everyone).
- Store no third-party credential unless a shipped feature needs it today.

## 7. Errors and options

- Add an error code only when the client does something different for it.
  Otherwise use the generic one for that status.
- Add a setting only when two real players want opposite things.

## 8. Checks proportional to the change

| Change | Check |
|---|---|
| Server only, no screen changes | type-check, the touched specs, one real request per new route against dev. No screenshots. |
| UI | type-check, lint, unit tests for logic, screenshots of the **changed** screens at the sizes players use (1280×720 and 854×432 in game). |
| Migration | the owner reads the SQL; a second generate is clean. |
| Slice close | use it in the real app; one short design review of the changed screens. No full score unless the owner asks. |

A check that cannot find a bug in this change is not run.

## 9. Stop and ask mid-slice

Besides the stop after every slice (section 4), stop and ask immediately when:

- you are about to add anything the approved plan does not list: a
  subsystem, a route, a setting, a dependency, a screen;
- a task needs a secret, a third-party scope or a new upstream;
- the slice is touching files it did not list, beyond small mechanical
  follow-ons (imports, i18n keys, a type);
- the work is no longer what was asked.

## 10. Every report says what shipped

Status updates lead with what a player can now do, then what is left. Counts of
tasks, artifacts and checks are not progress.
