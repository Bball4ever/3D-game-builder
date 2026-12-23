# How to work on Doughm

PLAN.md says what to build. This file says how to work.

## One step at a time
- Work through the steps in PLAN.md in order. The next step is the first one not marked (done).
- Only work on one step at a time. Never start the next step on your own.
- Before starting a step, check that the last step's PR is merged into main. If it isn't, stop and remind me to merge it.
- If a step needs a decision that isn't in PLAN.md (names, themes, or numbers that change how the game plays), ask me first and give me options to pick from.
- Plan first and wait for my OK before building.
- Build only that step. Start the work branch fresh from the latest main.
- Test it in the session: npm run build, npm run check-levels, the smoke test (npm run test:smoke: every level loads, I can move, shoot and get hit), and new Playwright tests in tests/ for everything the step adds. Take screenshots of anything visual.
- Don't rerun the full old checks in the session. GitHub runs them on every PR (npm run check-levels, npm run build and the whole Playwright suite).
- Exception: do run the full suite (npm test) in the session for big changes to the map format, pathfinding or the game loop, or when I ask.
- In the same PR, mark the step (done) in PLAN.md and add one line under "Done so far" saying what it added.
- Open a PR and watch it. If the GitHub check fails, read the error and push a fix to the same PR. Tell me when the check is green so I can merge.
- Then stop. End with a short checklist of what I should try when I play it.
- If I report problems, fix them in a new PR for the same step. Only move on when I say the step is good, like "ok next step".

## Always
- Follow the "Rules for building" section in PLAN.md.
- Never remove levels, maps or features unless the step says to.
- Keep plans easy to read: short sections and plain words.

## Plan review
Before showing me any plan, start a separate reviewer subagent that didn't write the plan. It checks the plan against this list, and you fix everything it finds. Then show me the fixed plan with a short "Review notes" section saying what was caught and changed.
- It matches the PLAN.md step and my picks, with nothing from later steps.
- No exploits: no farming coins, upgrades or bombs, no safe spots to cheese a boss or enemies, and no new movement that skips what a level is built around.
- Reachability: any new movement or map piece is counted in the level checker, the trap check (at every key stage) and the automatic wall height, so I can never get trapped or launched out of a level.
- Effects that could stack, like slows, have a rule such as the strongest one wins.
- Every enemy, boss and hazard attack has a clear warning I can react to.
- The math is checked, and every number a test expects matches the formula.
- Chromebook speed: pools, caps, instances, nothing heavy every frame, and anything made for a screen gets cleaned up when I leave it.
- Map symbols don't clash, including the same letter meaning two things in different grids.
- Old saves and old maps keep working, and Reset Progress clears anything new.
- Custom levels can't be used to break the main game's economy.
- Enemies are never made dumber to fix balance. Use numbers and level layouts instead.
- Test bots assume a real player misses a lot.
- Big work gets committed and pushed early, and split into more than one PR if needed.
- Anything the plan decided without asking me gets listed so I can change it.
