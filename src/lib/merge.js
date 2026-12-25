/**
 * Two copies of the same poems, made into one. The newest edit wins, and a deleted poem stays deleted unless it was
 * edited or brought back afterwards.
 * @typedef {{ id: string, updatedAt: number, [key: string]: any }} Poem
 * @typedef {{ poems: Poem[], deleted: Record<string, number> }} Copy
 * @param {Copy} a @param {Copy} b @returns {Copy}
 */
export function merge(a, b) {
  const deleted = { ...a.deleted };
  for (const [id, at] of Object.entries(b.deleted)) deleted[id] = Math.max(at, deleted[id] ?? 0);
  const poems = new Map(a.poems.map((p) => [p.id, p]));
  for (const p of b.poems) if (!poems.has(p.id) || p.updatedAt > /** @type {Poem} */ (poems.get(p.id)).updatedAt) poems.set(p.id, p);
  for (const [id, at] of Object.entries(deleted)) {
    const p = poems.get(id);
    if (p && p.updatedAt > at) delete deleted[id];
    else poems.delete(id);
  }
  return { poems: [...poems.values()].sort((x, y) => (x.id < y.id ? -1 : 1)), deleted };
}
