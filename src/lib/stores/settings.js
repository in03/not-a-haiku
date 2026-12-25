import { writable } from 'svelte/store';

export const defaultSettings = {
  poemType: 'haiku',
  enableTaskTracking: false, // poems can be ticked off
  enableConfetti: true, // leaves, these days
  elevenlabsApiKey: '', // for reading aloud
  ttsPauseDuration: 1.0, // seconds between lines
  enableSync: true // only does anything once signed in to GitHub
};


function safeGetStoredSettings() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem('app-settings');
      if (raw) {
        const parsed = JSON.parse(raw);
        // Only keep known keys to avoid carrying removed settings forward
        const filtered = Object.fromEntries(
          Object.keys(defaultSettings).map((key) => [
            key,
            Object.prototype.hasOwnProperty.call(parsed, key) ? parsed[key] : defaultSettings[/** @type {keyof typeof defaultSettings} */(key)]
          ])
        );
        return /** @type {typeof defaultSettings} */ (filtered);
      }
    }
  } catch (err) {
    console.warn('Failed to load settings from localStorage:', err);
  }
  return { ...defaultSettings };
}

/**
 * @param {typeof defaultSettings} value
 */
function persistSettings(value) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('app-settings', JSON.stringify(value));
    }
  } catch (err) {
    // Ignore storage errors
  }
}

function createSettingsStore() {
  const initial = safeGetStoredSettings();
  const { subscribe, set, update } = writable(initial);

  return {
    subscribe,
    /** @param {typeof defaultSettings} value */
    set: (value) => {
      persistSettings(value);
      set(value);
    },
    /** @param {(v: typeof defaultSettings) => typeof defaultSettings} updater */
    update: (updater) => update((current) => {
      const next = updater(current);
      persistSettings(next);
      return next;
    }),
    reset: () => {
      const next = { ...defaultSettings };
      persistSettings(next);
      set(next);
    },
    defaultSettings,
  };
}

export const settingsStore = createSettingsStore();


