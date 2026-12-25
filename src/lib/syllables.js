/**
 * Counts syllables: a dictionary lookup first, then a very small neural network for anything it hasn't heard of.
 */
import dictionary from './data/cmu-syllables.json?raw';
import { predictSyllables } from './syllable-model.js';

// Imported as text on purpose. As a normal JSON import, Vite writes all 126,000 words out as one giant object
// literal, and just reading it overflows the stack on an iPhone ("Maximum call stack size exceeded").
/** @type {Record<string, number>} */
const cmuDict = JSON.parse(dictionary);

/** @param {...any} args Only shows up when dev tools are set to "Verbose" */
function verboseLog(...args) {
  console.debug('[VERBOSE]', ...args);
}

/** @param {string} word */
function mlSyllableCount(word) {
  const guess = predictSyllables(word);
  verboseLog(`Model: "${word}" -> ${guess.toFixed(4)}`);
  return Math.max(1, Math.round(guess));
}

/**
 * Extract words with completion status from text
 */
function extractWordsWithBoundaries(text) {
  if (!text || text.trim().length === 0) return [];
  
  // Clean and split text
  const cleanedText = text.toLowerCase().replace(/[^a-z\s'-]/g, ' ');
  const words = cleanedText.split(/\s+/).filter(word => word.trim().length > 0);
  
  if (words.length === 0) return [];
  
  // Determine if text ends with complete word (space/punctuation after)
  // Also consider a word complete if it's followed by a newline (even without space)
  const textEndsComplete = /[\s\p{P}\n]$/.test(text);
  
  if (textEndsComplete) {
    // All words are complete
    return words.map(word => ({ word, isComplete: true }));
  } else {
    // Last word is partial, rest are complete
    const completeWords = words.slice(0, -1).map(word => ({ word, isComplete: true }));
    const partialWord = { word: words[words.length - 1], isComplete: false };
    return [...completeWords, partialWord];
  }
}

/**
 * Count syllables for a single word using hybrid approach
 */
async function countWordSyllables(word, isComplete) {
  const cleanWord = word.toLowerCase().replace(/[^a-z'-]/g, '');
  
  if (cleanWord.length === 0) return 0;
  
  const startTime = performance.now();
  
  // Special rule: Single letters are treated as words (1 syllable) when complete
  // This addresses the acronym vs word ambiguity mentioned in syllable-quirks.md
  if (cleanWord.length === 1 && isComplete) {
    verboseLog(`Single letter rule: "${cleanWord}" = 1 syllable (complete word)`);
    return 1;
  }
  
  // ALWAYS check dictionary first, regardless of completion status
  const dictResult = Object.hasOwn(cmuDict, cleanWord) ? cmuDict[cleanWord] : undefined; // hasOwn, or "constructor" isn't a number
  if (dictResult !== undefined) {
    const dictTime = performance.now() - startTime;
    verboseLog(`Dict lookup: "${cleanWord}" = ${dictResult} syllables (${dictTime.toFixed(2)}ms)`);
    return dictResult;
  }
  
  // If not in dictionary, use ML
  const mlResult = mlSyllableCount(cleanWord);
  const mlTime = performance.now() - startTime;
  verboseLog(`ML inference${isComplete ? '' : ' (partial)'}: "${cleanWord}" = ${mlResult} syllables (${mlTime.toFixed(2)}ms)`);
  
  return mlResult;
}

/**
 * Count total syllables in text using hybrid approach
 */
export async function countSyllables(text) {
  const words = extractWordsWithBoundaries(text);
  
  if (words.length === 0) return { total: 0, words: [] };
  
  let totalSyllables = 0;
  const wordBreakdown = [];
  
  for (const { word, isComplete } of words) {
    const syllables = await countWordSyllables(word, isComplete);
    totalSyllables += syllables;
    wordBreakdown.push({ word, syllables, isComplete });
  }
  
  return {
    total: totalSyllables,
    words: wordBreakdown
  };
}

/**
 * Count syllables for poem lines (returns array of counts)
 */
export async function countHaikuSyllables(content, expectedSyllables = [5, 7, 5]) {
  if (!content || content.trim().length === 0) {
    return new Array(expectedSyllables.length).fill(0);
  }
  
  const startTime = performance.now();
  const lines = content.split(/\r?\n/);
  const syllableCounts = [];
  
  for (let i = 0; i < expectedSyllables.length; i++) {
    const line = lines[i] || '';
    const result = await countSyllables(line.trim());
    syllableCounts.push(result.total);
  }
  
  const totalTime = performance.now() - startTime;
  verboseLog(`Poem validation: [${syllableCounts.join(', ')}] vs [${expectedSyllables.join(', ')}] (${totalTime.toFixed(2)}ms total)`);
  
  return syllableCounts;
}

/**
 * Validate poem structure and provide feedback
 */
export async function validateHaiku(content, expectedSyllables = [5, 7, 5], poemType = 'haiku') {
  const syllableCounts = await countHaikuSyllables(content, expectedSyllables);
  const lines = content.split(/\r?\n/).slice(0, expectedSyllables.length);
  
  // Require all required lines to exist and be non-empty
  const hasAllRequiredLines =
    lines.length === expectedSyllables.length && lines.every((line) => line.trim().length > 0);

  // Structure match across all expected lines
  const structureMatches = syllableCounts.every((count, index) => count === expectedSyllables[index]);

  // A poem is considered valid only when complete (prevents partial poems from being "valid")
  const isComplete = hasAllRequiredLines && structureMatches;
  const isValid = isComplete;
  
  // Generate feedback
  let feedback = '';
  if (isComplete) {
    feedback = `Perfect ${poemType}! You're a natural poet.`;
  } else if (!hasAllRequiredLines) {
    // Encourage finishing all lines when partial structure looks ok so far
    const presentLines = lines.filter((l) => l.trim().length > 0).length;
    if (presentLines > 0) {
      feedback = `Great start! Finish all ${expectedSyllables.length} lines.`;
    } else {
      feedback = `Write your ${poemType}...`;
    }
  } else {
    const issues = [];
    syllableCounts.forEach((count, index) => {
      const expected = expectedSyllables[index];
      if (count !== expected) {
        const lineNum = index + 1;
        if (count > expected) {
          issues.push(`Line ${lineNum} has too many syllables (${count}/${expected})`);
        } else if (count < expected && lines[index]?.trim()) {
          issues.push(`Line ${lineNum} needs more syllables (${count}/${expected})`);
        }
      }
    });
    feedback = issues.length > 0 ? issues[0] : `Keep writing your ${poemType}...`;
  }
  
  return {
    isValid,
    isComplete,
    syllableCounts,
    feedback
  };
}
