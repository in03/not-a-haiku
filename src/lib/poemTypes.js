/** Every kind of poem, by syllables per line. The keys are saved in people's settings, so don't rename them.
 * @type {Record<string, { name: string, shape: string, syllables: number[] }>} */
export const poemTypes = {
  haiku: { name: 'Haiku', shape: '5 7 5', syllables: [5, 7, 5] },
  tanka: { name: 'Tanka', shape: '5 7 5 7 7', syllables: [5, 7, 5, 7, 7] },
  cinquain: { name: 'Cinquain', shape: '2 4 6 8 2', syllables: [2, 4, 6, 8, 2] },
  shadorma: { name: 'Shadorma', shape: '3 5 3 3 7 5', syllables: [3, 5, 3, 3, 7, 5] },
  nonet: { name: 'Nonet', shape: '9 to 1', syllables: [9, 8, 7, 6, 5, 4, 3, 2, 1] },
  etheree: { name: 'Etheree', shape: '1 to 10', syllables: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
  etheree_desc: { name: 'Etheree', shape: '10 to 1', syllables: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1] }
};

/** @param {string} name */
export const withArticle = (name) => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;

/** Best guess at what an older poem was meant to be. @param {string} text @param {(line: string) => number} count */
export function guessType(text, count) {
  const counts = text.trim().split('\n').map(count);
  const off = (/** @type {number[]} */ goal) => (goal.length === counts.length ? goal.reduce((n, g, i) => n + Math.abs(g - counts[i]), 0) : Infinity);
  const [best, score] = Object.entries(poemTypes).map(([key, t]) => /** @type {const} */ ([key, off(t.syllables)])).sort((a, b) => a[1] - b[1])[0];
  return score === Infinity ? 'haiku' : best;
}
