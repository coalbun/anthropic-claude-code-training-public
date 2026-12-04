---
name: northwind-pr
description: Write a pull request description in the Northwind team's house format (Marcus's format) — ticket ID in the title, a plain-language summary, verification with the real commands and their output, the ticket's acceptance criteria ticked honestly, and what was deliberately not done. Use whenever the user asks to write, draft, redo or fix a PR description for a ticket branch, when a PR was sent back for its description, or invokes /northwind-pr. Takes an optional branch name; defaults to the current branch.
---

# /northwind-pr

Write the pull request description in the format the team reviewer expects. He sends back any PR whose description is missing a section, guesses at verification, or ticks a criterion that is not met. Get it right the first time.

## Usage

```
/northwind-pr                          # the current branch
/northwind-pr NWP-101-export-options   # a named branch
```

## 1. Find the branch and the ticket

- Use the branch the user named, otherwise `git branch --show-current`. Never run this against `main`.
- Worktrees share one repository, so a branch checked out in another worktree is still readable here by name. Read it with `git log` and `git diff`. Do not check it out.
- Take the ticket ID from the start of the branch name (`NWP-101-export-options` → `NWP-101`) and read `docs/tickets/<TICKET-ID>.md` in full. If there is no ticket ID or no ticket file, stop and ask. Do not invent one.

## 2. Read before you write

Do all of these before you write a single line of the description:

- Pick the base: the branch the PR targets, usually `main`. In a fork, local `main` can be behind the workshop repository, so compare against `upstream/main` when it exists, after `git fetch upstream`. Below, `<base>` means that branch.
- `git log <base>..<branch> --oneline` — what was committed, in what order
- `git diff <base>...<branch> --stat`, then the diff itself — what actually changed
- The ticket — the acceptance criteria and the out-of-scope notes, verbatim
- `docs/specs/<TICKET-ID>-*.md` if one exists — the plan, and where the build departed from it

## 3. Collect verification evidence — real only

A verification line may come from exactly three places:

1. A command run **in this conversation**, where its output is visible above.
2. A command you run **now**. Only run read-only checks such as `npm test`, and only where the branch is actually checked out. `git worktree list` shows where that is. Run it there, or not at all.
3. Something the user tells you they ran and saw.

For each line, write the command and the output that proves it, for example the test summary line. If you cannot point at the evidence, the step was not run. Put it under **Not verified** instead. Never write "tests pass", "checked in the browser" or "manually tested" without that evidence.

## 4. Check each acceptance criterion against the diff

Go criterion by criterion, in the ticket's order and with the ticket's wording. For each one, find the code that meets it.

- Met: `- [x]`, plus a short note on how.
- Partly met: `- [ ]`, plus **Partial:** what is done and what is not.
- Not met: `- [ ]`, plus **Not done:** and why.

Never tick a box because the work was intended or is "basically there".

## 5. Write it in this format

```
Title: <TICKET-ID>: <what it does, plain words, under ~70 chars>

## Ticket
Closes <TICKET-ID>

## What changed
One paragraph, plain language. What can someone do now that they could not
before? No file list — the diff is the file list.

## How I verified it
- `<command>` — <what it output, quoted where it matters>
- <what was clicked> — <what appeared>
**Not verified:** <anything not run, or "nothing — every step above was run">

## Acceptance criteria
- [x] <criterion, verbatim> — <how>
- [ ] <criterion, verbatim> — **Partial:** <what is missing>

## Deliberately not done
- <out of scope, left for a follow-up, or a known rough edge — and why>
```

If the branch fixed something beyond the ticket, add `## Bugs fixed along the way` before **Deliberately not done**: name the file and the root cause.

End the body with the attribution line the session requires, if any.

## 6. Hand it back

Write the body to a temp file (not in the repository), print the title and the full description, and offer the command:

- No PR yet: `gh pr create --title "<title>" --body-file <file>` (plus the `--repo`/`--head` the user's fork setup needs)
- PR already open: `gh pr edit <number> --body-file <file>`. Find the number with `gh pr list --repo <base repo> --head <branch> --state open`. For a fork, the head is `<login>:<branch>`.

Ask before running it. Opening or editing a PR is the user's call.

## Rules

- **Never claim a verification step that was not actually run.** This is the rule the reviewer checks first. If in doubt, put it under **Not verified**.
- **Every section, every time.** "Deliberately not done" is never omitted. If truly nothing was left out, say so in one line.
- **Criteria verbatim from the ticket.** Do not reword them to fit what was built.
- **Plain language.** "Ops can choose which columns go in the file" beats "implemented configurable column selection".
- **No placeholders, no emoji, no summary of the summary.**
