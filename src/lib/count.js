/** Counting, without the dictionary baked in, so it can be tested on its own. */

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = '. . twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');

/** 342 -> three hundred and forty two @param {number} n @returns {string} */
export function sayNumber(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : '');
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${sayNumber(n % 100)}` : ''}`;
  return `${sayNumber(Math.floor(n / 1000))} thousand${n % 1000 ? ` ${n % 1000 < 100 ? 'and ' : ''}${sayNumber(n % 1000)}` : ''}`;
}

/** @param {(word: string) => number | undefined} lookup @param {(word: string) => number} guess */
export function makeCounter(lookup, guess) {
  /** @param {string} raw anything between two spaces @returns {number} */
  const word = (raw) => {
    // phones type curly apostrophes, and accents shouldn't split a word in two
    const w = raw.toLowerCase().replace(/[\u2018\u2019\u02bc]/g, "'").normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ');
    let total = 0;
    for (const bit of w.match(/\d+|[a-z'-]*[a-z][a-z'-]*/g) ?? []) {
      if (/\d/.test(bit)) {
        const said = bit.length > 6 ? [...bit].map((d) => ONES[+d]).join(' ') : sayNumber(+bit);
        for (const s of said.split(' ')) total += lookup(s) ?? 1;
        continue;
      }
      const bare = bit.replace(/^['-]+|['-]+$/g, '');
      if (bare.length === 1) { total += 1; continue; }
      total += lookup(bit) ?? lookup(bare) ?? (bare.includes('-') ? bare.split('-').filter(Boolean).reduce((n, part) => n + word(part), 0) : Math.max(1, Math.round(guess(bare))));
    }
    return total;
  };
  /** @param {string} line */
  const line = (line) => line.split(/\s+/).reduce((n, w) => n + (w ? word(w) : 0), 0);
  return { word, line };
}

/**
 * Once a line has all its syllables, whatever comes next belongs on the line below.
 *
 * This looks at the text rather than at which key was pressed, because phones often don't say: words arrive by
 * swipe, autocorrect, dictation and paste. It only ever touches the end of the poem, never the middle.
 * @param {string} text @param {number[]} goal @param {(word: string) => number} count
 */
export function flow(text, goal, count) {
  const lines = text.split('\n');
  for (let i = lines.length - 1; i < goal.length - 1; i++) {
    let total = 0, cut = -1;
    for (const m of lines[i].matchAll(/\S+(?=(\s?))/g)) {
      total += count(m[0]);
      if (total > goal[i]) break;
      if (total === goal[i] && m[1]) cut = m.index + m[0].length; // only when the word is finished, so "hap" can still become "happy"
    }
    if (cut < 0) break;
    lines.push(lines[i].slice(cut).trimStart());
    lines[i] = lines[i].slice(0, cut);
  }
  return lines.join('\n');
}
