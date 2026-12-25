/** Keeps poems in a private GitHub gist, so they turn up on your other devices. */
import { get, writable } from 'svelte/store';
import { authStore } from './stores/auth.js';
import { settingsStore } from './stores/settings.js';
import { haikuStore, haikuDB, buried } from './stores/haiku-db.js';
import { merge } from './merge.js';

const FILE = 'haikus.json', DESCRIPTION = 'Haiku Collection - Synced from Not a Haiku app'; // how it finds the gist, so leave these be

/** @type {import('svelte/store').Writable<{ state: 'idle' | 'busy' | 'done' | 'failed', at?: number }>} */
export const syncStatus = writable({ state: 'idle' });

/** @param {string} path @param {RequestInit} [init] */
async function github(path, init) {
  const res = await fetch(`https://api.github.com${path}`, { cache: 'no-store', ...init, headers: { Authorization: `Bearer ${get(authStore).accessToken}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } });
  if (!res.ok) throw new Error(`GitHub said ${res.status}`);
  return res.json();
}

async function findGist() {
  for (let page = 1; page <= 20; page++) {
    const gists = await github(`/gists?per_page=100&page=${page}`);
    const found = gists.find((/** @type {any} */ g) => g.description === DESCRIPTION && g.files[FILE]);
    if (found || gists.length < 100) return found;
  }
}

async function run() {
  const found = await findGist();
  /** @type {import('./merge.js').Copy} */
  let remote = { poems: [], deleted: {} };
  if (found) {
    const file = (await github(`/gists/${found.id}`)).files[FILE];
    const saved = JSON.parse(file.truncated ? await (await fetch(file.raw_url)).text() : file.content);
    remote = { poems: saved.haikus ?? [], deleted: saved.deleted ?? {} };
  }
  const local = { poems: await haikuDB.getAll(), deleted: buried.read() };
  const both = merge(local, remote);
  await haikuDB.apply(both);
  buried.write(both.deleted);
  await haikuStore.load();

  // V1 stamped these on every poem at every sync. They'd make two identical copies look different.
  const same = (/** @type {import('./merge.js').Copy} */ c) => JSON.stringify([[...c.poems].sort((x, y) => (x.id < y.id ? -1 : 1)).map(({ syncedAt, gistId, ...p }) => p), Object.entries(c.deleted).sort()]);
  if (found && same(both) === same(remote)) return;
  const files = { [FILE]: { content: JSON.stringify({ version: 1, syncedAt: Date.now(), haikus: both.poems, deleted: both.deleted }, null, 2) } };
  await github(found ? `/gists/${found.id}` : '/gists', { method: found ? 'PATCH' : 'POST', body: JSON.stringify(found ? { files } : { description: DESCRIPTION, public: false, files }) });
}

let running = false, again = false;
/** @type {ReturnType<typeof setTimeout> | undefined} */
let timer;
export async function sync() {
  clearTimeout(timer);
  if (!get(authStore).accessToken || !get(settingsStore).enableSync) return;
  if (running) { again = true; return; }
  running = true;
  syncStatus.set({ state: 'busy' });
  try { await run(); syncStatus.set({ state: 'done', at: Date.now() }); }
  catch (error) { console.error('Sync failed:', error); syncStatus.set({ state: 'failed' }); }
  running = false;
  if (again) { again = false; syncSoon(); }
}
/** A moment after the last change, rather than on every one. */
export const syncSoon = () => { clearTimeout(timer); timer = setTimeout(sync, 1500); };
