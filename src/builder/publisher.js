// Publish levels: saves a level straight into src/levels/custom/ in the
// GitHub repo, so it shows up in Zane's Levels for everyone after the site
// redeploys.
//
// The Publisher Key (a fine grained GitHub token) is saved in this browser
// only. It's never in the code or the repo, and the only place it's ever sent
// is GitHub's API, by `github()` below.
import { CONFIG } from '../config.js';

const KEY_STORAGE = 'doughm.publisherKey.v1';
const API = 'https://api.github.com'; // the only address the key is sent to
const P = CONFIG.publish;

/** A plain-words problem talking to GitHub. `kind`: network, key, access, conflict, limit, other. */
export class PublishError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind;
  }
}

// --- The key ---------------------------------------------------------------
function readKey() {
  try {
    return localStorage.getItem(KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function hasKey() {
  return readKey() !== '';
}

export function forgetKey() {
  try {
    localStorage.removeItem(KEY_STORAGE);
  } catch {
    // nothing saved
  }
}

/**
 * Check a key with GitHub, then save it. Throws a PublishError (and saves
 * nothing) if it doesn't work.
 */
export async function saveKey(raw) {
  const key = String(raw ?? '').trim();
  if (!key) throw new PublishError('key', 'Paste your key first.');
  if (/\s/.test(key) || key.length < 20) throw new PublishError('key', "That doesn't look like a GitHub key. It should be one long word starting with github_pat_.");
  // Can it read the level folder? (Whether it can write is found out the
  // first time you publish: GitHub has no way to ask without writing.)
  await github(key, 'GET', `contents/${P.folder}?ref=${encodeURIComponent(P.branch)}`);
  try {
    localStorage.setItem(KEY_STORAGE, key);
  } catch {
    throw new PublishError('other', "Couldn't save the key: the browser's storage is full or blocked.");
  }
}

// --- Talking to GitHub -----------------------------------------------------
/** The repo path for a level file, only ever inside the custom levels folder. */
export function levelPath(file) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*\.txt$/.test(file) || file.length > 64) throw new PublishError('other', `"${file}" isn't a level file name.`);
  return `${P.folder}/${file}`;
}

async function github(key, method, path, body) {
  let res;
  try {
    res = await fetch(`${API}/repos/${P.owner}/${P.repo}/${path}`, {
      method,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${key}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new PublishError('network', "Couldn't reach GitHub. Check your internet and try again.");
  }
  if (res.ok) return res.status === 204 ? null : res.json();
  if (res.status === 401) throw new PublishError('key', "GitHub didn't accept the key. It may have expired or been typed wrong. Make a new one and save it in Settings.");
  if ((res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0') {
    throw new PublishError('limit', 'GitHub says there were too many tries. Wait a few minutes and try again.');
  }
  if (res.status === 403) throw new PublishError('access', "The key isn't allowed to change this repo. It needs access to 3D-game-builder with Contents: Read and write.");
  if (res.status === 404) throw new PublishError('missing', 'Not found on GitHub.');
  if (res.status === 409 || res.status === 422) throw new PublishError('conflict', 'That file changed on GitHub at the same time. Try again.');
  throw new PublishError('other', `GitHub said no (error ${res.status}). Try again in a bit.`);
}

function need() {
  const key = readKey();
  if (!key) throw new PublishError('key', 'Save a Publisher Key in Settings first.');
  return key;
}

/** Text → base64, UTF-8 safe, in chunks so big levels don't overflow. */
function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** The level files on GitHub right now: [{ file, sha }]. */
export async function listPublished() {
  let items;
  try {
    items = await github(need(), 'GET', `contents/${P.folder}?ref=${encodeURIComponent(P.branch)}`);
  } catch (e) {
    if (e.kind === 'missing') return [];
    throw e;
  }
  return (Array.isArray(items) ? items : []).filter((f) => f.type === 'file' && f.name.endsWith('.txt')).map((f) => ({ file: f.name, sha: f.sha }));
}

/** Save a level file. Pass `sha` (from listPublished) to replace one. */
export async function publish(file, text, name, sha) {
  const body = {
    message: `${sha ? 'Republish' : 'Publish'} level: ${oneLine(name)}`,
    content: toBase64(text),
    branch: P.branch,
    ...(sha ? { sha } : {}),
  };
  try {
    await github(need(), 'PUT', `contents/${levelPath(file)}`, body);
  } catch (e) {
    // A key without access to this repo gets "not found" from GitHub.
    if (e.kind === 'missing') throw new PublishError('access', "The key isn't allowed to change this repo. It needs access to 3D-game-builder with Contents: Read and write.");
    throw e;
  }
}

/** Remove a level file. Returns false if it was already gone. */
export async function unpublish(file, name) {
  const key = need();
  const path = `contents/${levelPath(file)}`;
  let found;
  try {
    found = await github(key, 'GET', `${path}?ref=${encodeURIComponent(P.branch)}`);
  } catch (e) {
    if (e.kind === 'missing') return false;
    throw e;
  }
  try {
    await github(key, 'DELETE', path, { message: `Unpublish level: ${oneLine(name)}`, sha: found.sha, branch: P.branch });
  } catch (e) {
    if (e.kind === 'missing') return false;
    throw e;
  }
  return true;
}

function oneLine(s) {
  return String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Untitled';
}
