import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';

/** A plain boss material. */
export function bossMat(scene, name, color, emissive = [0, 0, 0]) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = new Color3(...color);
  m.emissiveColor = new Color3(...emissive);
  m.specularColor = new Color3(0.05, 0.05, 0.05);
  return m;
}
