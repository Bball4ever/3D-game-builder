# Tests

The Playwright tests check the game in a real (headless) Chromium. They
replace the old one-off check scripts.

## Running them

- `npm test` runs every test. It builds nothing: run `npm run build` first.
- `npm run test:smoke` runs the quick smoke test (every level loads, you can
  move, shoot and get hit).
- `npx playwright test tests/shop.spec.js` runs one file.

The config starts one `vite preview` server on port 4173 and every test
shares it. If one is already running, local runs reuse it.

## How the tests work

- Most tests stop the game's render loop and step it by hand, 1/60 s at a
  time (`freezeSim` and `sim` in `helpers.js`). That makes them exact: the
  same numbers every run.
- A few things only happen in real time: hit and damage markers fading,
  the par timer, the scope with real keys, draw calls. Those files ask for
  one retry (`test.describe.configure({ retries: 1 })`), so a slow machine
  doesn't fail them.
- Tests that walk through several level starts (Next Level, Next World, Play
  Again, a custom level) get 4 minutes instead of 2 (`test.setTimeout`). On
  GitHub every level start is drawn on the CPU and can take ~20 s.
- Where the game uses chance (shotgun spread, splash spread, where stash
  items land), tests check a range or a rule, not one number.
- Every test fails if the page logs an error.

## Files

- `helpers.js`: the shared setup and stepping helpers.
- `maps/`: test maps (Dash Test, Bomb Test, Key Test, Corner Test and the
  shelf maps).
- `node/`: the map-text round trip, run in Node with a loader for the
  `.txt` level files.

## On GitHub

`.github/workflows/tests.yml` runs `npm run check-levels`, `npm run build`
and the whole suite on every pull request. If it fails, the Playwright
report is saved with the run.
