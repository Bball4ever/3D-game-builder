// All game numbers live here so they're easy to tweak.
// Distances are in meters, times in seconds, speeds in m/s.

export const CONFIG = {
  tickRate: 60, // fixed simulation steps per second

  move: {
    walkSpeed: 6,
    groundAccel: 60, // m/s² toward the target velocity while grounded (also acts as friction)
    airAccel: 12, // m/s² of air control
    gravity: 25, // m/s²
    jumpHeight: 2.4, // the feet rise this high: clears 2 m boxes, not 3 m
    maxFallSpeed: 50,
    coyoteTime: 0.1, // after leaving a ledge you can still jump
    jumpBuffer: 0.1, // a jump press is remembered this long before landing
    width: 0.8, // player collision box is width × height × width
    height: 1.8,
    eyeHeight: 1.6, // above the feet
    mouseRadiansPerPixel: 0.002, // at sensitivity 1
    maxPitch: (89 * Math.PI) / 180,
  },

  player: {
    maxHealth: 100,
    spawn: [0, 0, -10], // feet position
    hurtFlashTime: 0.35,
  },

  pistol: {
    damage: 20,
    fireInterval: 0.25, // minimum time between shots
    shotBuffer: 0.1, // a click this long before the gun is ready still fires
    range: 100,
    flashTime: 0.06,
    flashIntensity: 2.5, // brightness of the muzzle flash light
    recoilKick: 0.06, // view-model kick back per shot
  },

  moldyDough: {
    health: 60,
    speed: 3.5,
    size: [1.2, 1.2, 1.2], // collision box
    attackRange: 1.6, // center to center, horizontal
    attackWindup: 0.35, // delay before the first hit after reaching you
    attackCooldown: 1,
    damage: 15,
    coins: [1, 2], // min, max dropped
    donutChance: 0.2, // chance to also drop a healing donut
  },

  crumbSpitter: {
    health: 40,
    speed: 2.5,
    size: [0.9, 1.6, 0.9],
    minDistance: 9, // backs away if you're closer than this
    maxDistance: 15, // moves closer if you're farther than this
    strafeSwitchTime: 2, // how often it changes strafe direction
    fireInterval: 2,
    firstShotDelay: 1.2, // after spawning
    mouthHeight: 1.2, // where crumbs come from, above its feet
    coins: [2, 3],
  },

  crumb: {
    speed: 8, // slower than the player, so you can strafe out of the way
    damage: 10,
    radius: 0.2,
    lifetime: 6,
  },

  waves: {
    firstWaveSize: 3,
    growthPerWave: 2, // each wave has this many more enemies
    spitterSharePerWave: 0.15, // Crumb Spitter share grows by this each wave (0 in wave 1)
    spitterShareMax: 0.5,
    maxAlive: 15, // the rest of a wave spawns as others die
    spawnInterval: 0.6, // time between spawns within a wave
    breakTime: 3, // pause between waves
  },

  coins: {
    pickupRadius: 1.2,
    spinSpeed: 3, // radians per second
    popSpeed: 3, // how hard they burst out of a dead enemy
  },

  donut: {
    heal: 25,
    pickupRadius: 1.2,
  },
};
