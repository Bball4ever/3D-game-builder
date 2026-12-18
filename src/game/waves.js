import { CONFIG } from '../config.js';

const W = CONFIG.waves;

/** Which enemies make up wave n (1-based). */
export function waveComposition(n) {
  const total = W.firstWaveSize + W.growthPerWave * (n - 1);
  const share = Math.min(W.spitterShareMax, W.spitterSharePerWave * (n - 1));
  const spitters = Math.round(total * share);
  const list = [
    ...Array(total - spitters).fill('moldyDough'),
    ...Array(spitters).fill('crumbSpitter'),
  ];
  // Shuffle so types arrive mixed.
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/**
 * Wave director: spawns each wave's enemies one at a time, never more than
 * maxAlive at once, and starts the next wave after a short break once
 * everything is dead.
 */
export function createWaves({ spawnPoints, spawnEnemy, aliveCount, playerPosition, onWaveStart }) {
  let wave = 0;
  let queue = [];
  let spawnTimer = 0;
  let breakTimer = 0;
  let paused = false; // for testing and debugging

  function startWave(n) {
    wave = n;
    queue = waveComposition(n);
    spawnTimer = 0.5;
    onWaveStart(n);
  }

  /** Pick one of the spawn points farthest from the player. */
  function pickSpawnPoint() {
    const p = playerPosition();
    const sorted = [...spawnPoints].sort(
      (a, b) => Math.hypot(b[0] - p[0], b[2] - p[2]) - Math.hypot(a[0] - p[0], a[2] - p[2]),
    );
    return sorted[Math.floor(Math.random() * Math.min(3, sorted.length))];
  }

  function tick(dt) {
    if (paused) return;
    if (queue.length > 0) {
      spawnTimer -= dt;
      if (spawnTimer <= 0 && aliveCount() < W.maxAlive) {
        spawnEnemy(queue.shift(), pickSpawnPoint());
        spawnTimer = W.spawnInterval;
      }
    } else if (aliveCount() === 0) {
      breakTimer += dt;
      if (breakTimer >= W.breakTime) {
        breakTimer = 0;
        startWave(wave + 1);
      }
    }
  }

  function reset() {
    breakTimer = 0;
    startWave(1);
  }

  return {
    tick,
    reset,
    setPaused(v) {
      paused = v;
    },
    /** Jump straight to wave n (testing and debugging). */
    debugStartWave(n) {
      breakTimer = 0;
      startWave(n);
    },
    get wave() {
      return wave;
    },
    get remainingToSpawn() {
      return queue.length;
    },
  };
}
