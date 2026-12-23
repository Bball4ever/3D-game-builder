// Lets Node import the game's level files the way Vite does ('./level1.txt?raw').
import fs from 'node:fs';

export async function load(url, ctx, next) {
  const u = url.split('?')[0];
  if (u.endsWith('.txt')) return { format: 'module', shortCircuit: true, source: `export default ${JSON.stringify(fs.readFileSync(new URL(u), 'utf8'))};` };
  return next(url, ctx);
}
