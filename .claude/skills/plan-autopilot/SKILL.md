---
name: plan-autopilot
description: Start a session by planning the project together with the user (goals, the step list, every decision up front), then, after one clear "go", work through the steps on your own for hours with no more approvals. Each step gets a plan checked by a separate reviewer subagent, a build, in-session tests, and a PR watched until CI is green, then the next step. Use when the user types /plan-autopilot, wants to plan a project and then have Claude "go and go", work while they're away, or come back to PRs ready to merge.
---

# Plan Autopilot

This skill has two phases:
1. **Kickoff**, together with the user, at the start of the chat. You agree on the plan and settle every decision.
2. **Autopilot**, after they say go. No more questions: you work the plan until it's done.

## Phase 1: Kickoff (with the user)

Do this first, every time the skill starts. Skip it only if the user says the plan is already settled ("skip kickoff", "plan's done, just go"). If they do, read PLAN.md, confirm it has steps, and go straight to Phase 2.

The goal is that the user won't be needed again until there are PRs to merge. So **ask everything now**: anything you'd otherwise have to guess during autopilot is a question for the kickoff.

### 1. Learn the project
- Read what's there: PLAN.md, CLAUDE.md, README, the code layout, the test scripts and the CI workflow.
- Summarize it back in a few plain lines: what exists, what's done, what's next.
- If there's no repo or plan yet, ask:
  - what they're making, and who it's for;
  - the tech, such as Babylon.js with Vite;
  - what "done" looks like for the first playable version.

### 2. Shape the step list together
- Draft or update the steps in PLAN.md:
  - small, ordered steps, each shippable as one PR or a few;
  - each with a clear "this step adds..." line;
  - nothing that depends on a later step.
- Show the draft, ask what to add, cut, merge or reorder, and revise it. Repeat until they're happy.

### 3. Settle the decisions up front
- Go through each step and list every choice that changes the result: names, themes, look, numbers that change how it plays, controls, what's in and out of scope.
- Ask about them in batches, a few questions at a time, each with 2–4 concrete options and your recommendation first.
- Write the answers into the step text in PLAN.md, so autopilot never has to guess.
- Anything still open gets a written default ("if unsure: X"), and the user gets to see it.

### 4. Agree on how autopilot will run
Confirm, or fill in from the defaults below:
- **When to stop.** A time, a step number, or "until the list is done".
- **Off-limits.** Anything they don't want touched.
- **Fast checks.** The test commands for the session: build, the project's checker, the smoke test.
- **CI.** Confirm CI runs the full suite on PRs. If there's no CI, offer to set it up as the first step.
- **Reviewer checklist.** The project's own review list. Offer `reviewer-checklist.md` as the starting point and add their rules to CLAUDE.md.
- **Merging.** PRs will stack, and they merge them in order when they're back.

### 5. Write it down and get one clear "go"
- Save the step list, the decisions and the rules in PLAN.md and CLAUDE.md. They go in the first PR, or in a "Plan" PR that the first step stacks on.
- Show a short final summary:
  - the steps in order;
  - the key decisions;
  - when to stop;
  - what autopilot will and won't do.
- Ask once: "Ready for me to start? After this I won't ask anything until there are PRs to merge."
- When they say yes, go to Phase 2. Changing the plan later is still fine if they ask: update PLAN.md, then carry on.

## Phase 2: Autopilot

From here, run the project's step list unattended. Each step goes plan → independent review → build → test → PR → green CI, then straight on to the next step. When the user comes back, a row of green PRs is waiting to be merged in order.

## When autopilot applies

The kickoff ended with the user's "go", or the user has said something like:
- "don't ask me to approve plans";
- "use the recommended answer";
- "keep going until I'm back";
- "I want PRs ready to merge when I return".

That counts as standing permission for this session: plan, build, push to work branches, open PRs and watch them.

It does **not** cover:
- merging;
- deleting branches or repositories;
- touching secrets;
- publishing anything outside the repo;
- anything the project's own rules forbid.

## Standing rules (these override "ask first" habits)

1. **No approval waits.** If the reviewer subagent passes a plan, accept it and build. The user can change it later.
2. **No questions.** Decisions were settled at kickoff. If a new one comes up, take the recommended option (or the default written at kickoff) and list it.
3. **Multiple choice means do all of them.** When options aren't exclusive, build every one. Split the work into more PRs if needed.
4. **Write down every choice you made yourself.** Each PR body has a "Picks made without asking" list, so the user can change any of them.
5. **Order is fixed.** The next step is the first one not marked done. Never skip ahead, and never start work from a later step inside an earlier one.
6. **Split big steps.** If a plan is too big for one PR, cut it into parts (30a, 30b, ...). Each part gets its own PR.
7. **Bugs: reproduce first.** Before fixing a reported bug, make it happen yourself, with a test or a script. If you can't, don't fix it: say so in the plan and the PR.
8. **Never make the product worse to pass a check.**
   - Don't remove features, content or tests.
   - Never skip, disable or loosen a test to get green.
   - Fix the root cause.

Also read the project's CLAUDE.md and PLAN.md "rules" sections and follow them. Where they say "stop and wait for me", the user's autonomy request wins. The only exception is merging, which is always theirs.

## The loop, for each step

### 1. Start
- Fetch the latest default branch. Read the step's text in full.
- If the previous step's PR isn't merged yet, **stack**:
  - branch from the previous step's branch;
  - open the PR against `main` anyway;
  - start the PR body with "**Merge #N first.** This branch is stacked on it."
- Use one git worktree per step, so stacked steps don't fight:
  `git worktree add <scratch>/wNN -b <branch> <base>`.
  - Symlink `node_modules` (or the equivalent) instead of reinstalling.
  - Give each worktree its own dev or preview port.
  - Keep temp configs, such as a port-patched test config, out of commits: `git add -A ':!pw-tmp.config.js'`.

### 2. Plan
Write a short plan in plain words:
- what changes;
- which files;
- the numbers and formulas;
- the tests you'll add;
- the reproduction for any bug;
- the picks you made.

### 3. Review (always a separate subagent)
- Start a reviewer subagent that did not write the plan, using the template in `reviewer-checklist.md` with the project's own checklist added.
- Fix **everything** it finds. If a finding is wrong, record why.
- If the fixes were big, review again.
- Keep a short "Review notes" list: what the reviewer caught and what changed. It goes in the PR body.
- After the code is written, run a second reviewer on the diff if the step is large. This catches edge cases the plan missed, like state that isn't reset on respawn or flags that never re-arm.

### 4. Build
- Keep tunable numbers in the project's config file, not inline.
- Keep old saves and old data formats working.
- Make sure any "reset" feature clears new state.
- Commit and push early on big work, so nothing is lost if the container dies.

### 5. Test in the session: cheap and targeted (this preserves credits)
CI runs the full suite on every PR, so don't pay for it twice. In the session, run only:
- the build;
- the project's fast static checks, such as a level or map checker or the linter;
- the smoke test;
- **the new tests for this step**, plus the specs for the files you touched.

Run the full suite in the session only for big changes to core systems (map format, pathfinding, game loop), or when the user asks.

Make the tests honest:
- Assert numbers that come from the formula, with the math in a comment.
- For a bug fix, the test should fail before the fix and pass after it.
- Test bots and simulations should assume a real player misses a lot.
- Take screenshots of anything visual (deviceScaleFactor 2 for ones the user will see).

Stay inside the container's limits:
- **Run one heavy test job at a time.** Parallel browser suites cause out-of-memory kills, which look like random failures. Use `--workers 1` or `2`.
- Never rebuild an output folder (`dist`) while a test run is serving it.
- Long runs go in the background. You're re-invoked when they finish, so don't poll with sleep.

### 6. Docs, in the same PR
- Mark the step `(done)` in PLAN.md and add one line under "Done so far".
- If the step came from an audit or issue list, mark those item numbers done.
- Update the README or help text when behavior changes.

### 7. PR
- Use `gh api repos/{owner}/{repo}/pulls -f title=... -f head=... -f base=main -F body=@body.md`. Fill the body from `pr-template.md`.
- Subscribe to the PR's activity right away. CI results and reviews then wake you, so **don't poll**.
- Set one safety-net check-in with `send_later` about 50 minutes out, then about every 4 hours while it only waits on CI. Cancel it when everything is merged.
- **Then move straight on to the next step.** Don't wait for CI first: stack the next step on this branch.

### 8. When CI reports
- **Green:** note it, and keep working.
- **Red:**
  - read the failing job's log and reproduce it locally;
  - fix the root cause;
  - run the failing test plus the fast checks;
  - push to the same branch.
  Everything stacked above that branch also needs the fix: merge the fixed branch up into each one.
- **Cancelled** (jobs stopped together mid-run, not a test failure):
  - check the job steps to confirm nothing failed;
  - re-run the failed jobs once with `gh api -X POST repos/{o}/{r}/actions/runs/{id}/rerun-failed-jobs`;
  - don't push an empty commit.
- **Merged:** the subscription ends by itself. Tell the user what's next in the merge order.

## Reporting to the user

Keep updates short, and in plain words. When there's a natural pause, or when work is all queued, give them:
- a table of PRs in **merge order**, with each one's check status;
- for each bug, whether you reproduced it, and what you actually saw if it differed from the report;
- any results that moved the wrong way, said plainly (bot or benchmark numbers);
- every pick you made without asking;
- a short **"what to try"** checklist of things to do in the product.

If the user asks "do you need me?", answer honestly. If nothing is blocked, say so and keep going.

## When the list runs out

- Stop building. Don't invent new steps.
- Cancel pending check-ins, and confirm the default branch has every step marked done.
- Give the final summary and the "what to try" checklist.
- Offer to archive the session.

## Never, whatever the autonomy level

- Merge or approve PRs.
- Force-push or rewrite history on shared branches.
- Ask for or handle secrets in chat. Keys go only through the platform's credential tools.
- Put model names or the user's personal details in commits, PRs or code.
- Remove levels, content or features that a step didn't ask to remove.
- Make enemies, AI or opponents dumber to fix balance. Tune numbers and layouts instead.
