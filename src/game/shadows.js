// Step 22 part 3b: shadows from the main light ('sun'), only when the Shadows
// setting is on and Graphics is Models. Turning them off removes the shadow
// generator completely, so off costs nothing. Kept cheap for a Chromebook:
// one small shadow map, redrawn every other frame, covering the area around
// you (it follows you), with a plain soft filter. Only enemies, bosses and
// pickups cast; floors, shelves and counter tops receive. Guns, mitts, flames,
// warnings, rings and lanes never cast or receive, so warnings keep their
// contrast. (Made in the game, never in the level builder: its 3D view has
// no shadows.)
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'; // side effect: shadows render
import { CONFIG } from '../config.js';
import { getGraphics, getShadows, onChange as onSettingsChange } from '../input/settings.js';

const SH = CONFIG.shadows;

/**
 * `casters()` returns the meshes that cast right now (enemies, the boss,
 * pickups); `receivers()` the level meshes that get shadows; `center()` where
 * you are.
 */
export function createShadows(scene, { casters, receivers, center }) {
  const sun = scene.getLightByName('sun');
  const hemi = scene.getLightByName('hemi');
  const normal = { sun: sun?.intensity, hemi: hemi?.intensity };
  let gen = null;
  let refreshIn = 0;
  const wanted = () => !!sun && getShadows() && getGraphics() === 'models';

  function setReceivers(on) {
    for (const m of receivers()) m.receiveShadows = on;
  }
  function start() {
    gen = new ShadowGenerator(SH.mapSize, sun);
    gen.usePoissonSampling = true; // a plain soft filter, no blur
    gen.bias = SH.bias;
    gen.getShadowMap().refreshRate = SH.refreshEvery; // every other frame
    sun.autoUpdateExtends = false;
    sun.autoCalcShadowZBounds = false;
    sun.shadowFrustumSize = SH.area;
    sun.shadowMinZ = 1;
    sun.shadowMaxZ = SH.lightDistance * 2;
    setReceivers(true);
    sun.intensity = SH.sunIntensity;
    if (hemi) hemi.intensity = SH.hemiIntensity;
    refreshIn = 0;
  }
  function stop() {
    if (!gen) return;
    gen.dispose();
    gen = null;
    setReceivers(false);
    sun.intensity = normal.sun;
    if (hemi) hemi.intensity = normal.hemi;
  }
  function apply() {
    if (wanted() && !gen) start();
    else if (!wanted() && gen) stop();
  }
  const stopListening = onSettingsChange(apply);
  apply();

  return {
    /** Each frame: follow you, and now and then refresh the list of casters (cheap). */
    tick(dt) {
      if (!gen) return;
      const [x, y, z] = center();
      const d = sun.direction;
      sun.position.set(x - d.x * SH.lightDistance, y - d.y * SH.lightDistance, z - d.z * SH.lightDistance);
      refreshIn -= dt;
      if (refreshIn <= 0) {
        refreshIn = SH.castersEvery;
        gen.getShadowMap().renderList = casters().filter((m) => m.isEnabled() && m.isVisible && m.getTotalVertices() > 0);
      }
    },
    /** A new level was built: its floors and shelves get shadows if they're on. */
    levelBuilt() {
      if (gen) setReceivers(true);
      refreshIn = 0;
    },
    get on() {
      return !!gen;
    },
    /** For tests: the shadow generator (null when off). */
    get generator() {
      return gen;
    },
    dispose() {
      stopListening();
      stop();
    },
  };
}
