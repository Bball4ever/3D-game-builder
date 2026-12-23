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
