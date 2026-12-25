/** Counts syllables: a dictionary lookup first, then a very small neural network for anything it hasn't heard of. */
import dictionary from './data/cmu-syllables.json?raw';
import { predictSyllables } from './syllable-model.js';
import { makeCounter, flow as flowWith } from './count.js';

// Imported as text on purpose. As a normal JSON import, Vite writes all 126,000 words out as one giant object
// literal, and just reading it overflows the stack on an iPhone ("Maximum call stack size exceeded").
/** @type {Record<string, number>} */
const words = JSON.parse(dictionary);

const counter = makeCounter((w) => (Object.hasOwn(words, w) ? words[w] : undefined), predictSyllables); // hasOwn, or "constructor" isn't a number
export const countWord = counter.word, countLine = counter.line;
/** @param {string} text @param {number[]} goal */
export const flow = (text, goal) => flowWith(text, goal, countWord);
/** @param {string} text @param {number[]} goal */
export const isExact = (text, goal) => {
  const lines = text.trim().split('\n');
  return lines.length === goal.length && lines.every((l, i) => countLine(l) === goal[i]);
};
