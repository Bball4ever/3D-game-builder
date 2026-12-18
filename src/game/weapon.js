import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CONFIG } from '../config.js';

const GUN = CONFIG.pistol;
const REST = new Vector3(0.2, -0.19, 0.5); // view-model position relative to the camera
const IMPACT_TIME = 0.08;

function material(scene, name, color, emissive = false) {
  const mat = new StandardMaterial(name, scene);
  if (emissive) {
    mat.emissiveColor = new Color3(...color);
    mat.disableLighting = true;
  } else {
    mat.diffuseColor = new Color3(...color);
  }
  return mat;
}

/**
 * The pistol: view model, fire timing, muzzle flash and impact spark.
 * Hit detection is done by the game with the aim ray (see game.js).
 * Every mesh and the flash light are created once and reused, so firing
 * never creates objects or recompiles shaders.
 */
export function createPistol(scene, camera) {
  // View model, drawn on top of the world (rendering group 1) so it never
  // clips into walls.
  const root = new TransformNode('pistol', scene);
  root.parent = camera;
  root.position.copyFrom(REST);

  const metal = material(scene, 'pistolMetal', [0.22, 0.22, 0.25]);
  const grip = material(scene, 'pistolGrip', [0.45, 0.28, 0.16]);
  const parts = [
    [{ width: 0.055, height: 0.06, depth: 0.24 }, [0, 0, 0.04], metal], // slide
    [{ width: 0.05, height: 0.11, depth: 0.065 }, [0, -0.075, -0.045], grip], // grip
    [{ width: 0.03, height: 0.03, depth: 0.05 }, [0, 0.003, 0.18], metal], // barrel tip
  ];
  for (const [size, pos, mat] of parts) {
    const m = MeshBuilder.CreateBox('pistolPart', size, scene);
    m.parent = root;
    m.position.set(...pos);
    m.material = mat;
    m.renderingGroupId = 1;
    m.isPickable = false;
  }

  // Muzzle flash: one glowing shape and one light, toggled on and off.
  const flash = MeshBuilder.CreateSphere('muzzleFlash', { diameter: 0.08, segments: 6 }, scene);
  flash.parent = root;
  flash.position.set(0, 0.003, 0.24);
  flash.scaling.set(1, 1, 1.6);
  flash.material = material(scene, 'flashMat', [1, 0.85, 0.4], true);
  flash.renderingGroupId = 1;
  flash.isPickable = false;
  flash.isVisible = false;

  const light = new PointLight('muzzleLight', Vector3.Zero(), scene);
  light.parent = flash;
  light.diffuse = new Color3(1, 0.75, 0.35);
  light.specular = Color3.Black();
  light.range = 12;
  light.intensity = 0; // stays in the scene; only its brightness changes

  // Spark where a shot lands.
  const impact = MeshBuilder.CreateSphere('impact', { diameter: 0.18, segments: 6 }, scene);
  impact.material = material(scene, 'impactMat', [1, 0.95, 0.7], true);
  impact.isPickable = false;
  impact.isVisible = false;

  let cooldown = 0;
  let shotBuffer = 0;
  let flashTimer = 0;
  let impactTimer = 0;
  let recoil = 0;

  return {
    /**
     * Advance timers. `triggerPressed` is true on the step Shoot was pressed.
     * Returns true if a shot fires this step.
     */
    tick(dt, triggerPressed) {
      cooldown = Math.max(0, cooldown - dt);
      if (triggerPressed) shotBuffer = GUN.shotBuffer;
      let fired = false;
      if (shotBuffer > 0 && cooldown === 0) {
        fired = true;
        shotBuffer = 0;
        cooldown = GUN.fireInterval;
        flashTimer = GUN.flashTime;
        recoil = 1;
      }
      shotBuffer = Math.max(0, shotBuffer - dt);

      flashTimer = Math.max(0, flashTimer - dt);
      flash.isVisible = flashTimer > 0;
      light.intensity = flashTimer > 0 ? GUN.flashIntensity * (flashTimer / GUN.flashTime) : 0;

      impactTimer = Math.max(0, impactTimer - dt);
      impact.isVisible = impactTimer > 0;

      recoil = Math.max(0, recoil - dt * 8);
      root.position.set(REST.x, REST.y + recoil * 0.02, REST.z - recoil * GUN.recoilKick);
      root.rotation.x = -recoil * 0.15;
      return fired;
    },
    /** Show the spark at a world point. */
    showImpact([x, y, z]) {
      impact.position.set(x, y, z);
      impactTimer = IMPACT_TIME;
      impact.isVisible = true;
    },
    reset() {
      cooldown = shotBuffer = flashTimer = impactTimer = recoil = 0;
      flash.isVisible = impact.isVisible = false;
      light.intensity = 0;
    },
    setVisible(v) {
      root.setEnabled(v);
    },
  };
}
