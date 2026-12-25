/**
 * The syllable model, in plain JavaScript.
 *
 * It's a bidirectional GRU, another GRU and a single output: 6,833 numbers in all. That used to run through
 * onnxruntime-web, which meant a 22 MB WebAssembly download that iPhones regularly gave up on. This does the
 * same sums with nothing to download, nothing to wait for and nothing to fail.
 */
import encoded from '../ml/syllable-weights.js';
import metadata from '../ml/model_metadata.json' with { type: 'json' };

const { alphabet, max_word_length: LENGTH, alphabet_size: LETTERS } = metadata.character_encoding;
const UNITS = 16;

const weights = new Float32Array(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)).buffer);
let offset = 0;
/** @param {number} n */
const take = (n) => weights.subarray(offset, (offset += n));
/** @param {number} n */
const twice = (n) => [take(n), take(n)];

const GATES = 3 * UNITS; // update, reset and candidate rows, in that order
const [forwardW, backwardW] = twice(GATES * LETTERS);
const [forwardR, backwardR] = twice(GATES * UNITS);
const [forwardB, backwardB] = twice(GATES * 2);
const forward = { W: forwardW, R: forwardR, B: forwardB, inputs: LETTERS };
const backward = { W: backwardW, R: backwardR, B: backwardB, inputs: LETTERS };
const second = { W: take(GATES * UNITS * 2), R: take(GATES * UNITS), B: take(GATES * 2), inputs: UNITS * 2 };
const denseW = take(UNITS);
const denseB = take(1)[0];

/** @param {number} x */
const sigmoid = (x) => 1 / (1 + Math.exp(-x));

/**
 * One step of a GRU (the "linear before reset" kind that Keras exports).
 * @param {{ W: Float32Array, R: Float32Array, B: Float32Array, inputs: number }} layer
 * @param {ArrayLike<number>} x
 * @param {Float64Array} h
 */
function step({ W, R, B, inputs }, x, h) {
  const next = new Float64Array(UNITS);
  /** @param {number} row */
  const fromInput = (row) => { let sum = B[row]; for (let i = 0; i < inputs; i++) if (x[i]) sum += W[row * inputs + i] * x[i]; return sum; };
  /** @param {number} row */
  const fromMemory = (row) => { let sum = B[GATES + row]; for (let i = 0; i < UNITS; i++) sum += R[row * UNITS + i] * h[i]; return sum; };
  for (let u = 0; u < UNITS; u++) {
    const update = sigmoid(fromInput(u) + fromMemory(u));
    const reset = sigmoid(fromInput(UNITS + u) + fromMemory(UNITS + u));
    const candidate = Math.tanh(fromInput(2 * UNITS + u) + reset * fromMemory(2 * UNITS + u));
    next[u] = (1 - update) * candidate + update * h[u];
  }
  return next;
}

/**
 * The model's raw guess, before rounding.
 * @param {string} word lowercase letters, apostrophes and hyphens
 */
export function predictSyllables(word) {
  const letters = Array.from({ length: LENGTH }, (_, i) => {
    const row = new Float32Array(LETTERS), at = i < word.length ? alphabet.indexOf(word[i]) : -1;
    if (at >= 0) row[at] = 1;
    return row;
  });

  const seen = letters.map(() => new Float64Array(UNITS * 2));
  let h = new Float64Array(UNITS);
  for (let i = 0; i < LENGTH; i++) { h = step(forward, letters[i], h); seen[i].set(h, 0); }
  h = new Float64Array(UNITS);
  for (let i = LENGTH - 1; i >= 0; i--) { h = step(backward, letters[i], h); seen[i].set(h, UNITS); }

  h = new Float64Array(UNITS);
  for (const x of seen) h = step(second, x, h);
  return h.reduce((sum, value, i) => sum + value * denseW[i], denseB);
}
