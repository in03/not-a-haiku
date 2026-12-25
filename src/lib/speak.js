/** Reads a poem aloud with ElevenLabs, using your own key. One at a time: starting another stops the first. */
const VOICE = 'pNInz6obpgDQGcFmaJgB', SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
/** @type {HTMLAudioElement | undefined} */
let audio;
let turn = 0;

export function hush() { turn++; audio?.pause(); }

/** @param {string} text @param {string} key @param {number} pause seconds between lines @returns {Promise<void>} resolves when it stops */
export async function speak(text, key, pause) {
  hush();
  const mine = turn;
  audio ??= new Audio();
  audio.src = SILENCE;
  audio.play().catch(() => {}); // iPhones only allow sound that starts on the tap itself, so claim it before waiting
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text.replace(/\n/g, ` <break time="${pause}s" />\n`), model_id: 'eleven_flash_v2_5' })
  });
  if (!res.ok) throw new Error(res.status === 401 ? 'ElevenLabs didn’t accept that key.' : `ElevenLabs said ${res.status}.`);
  const url = URL.createObjectURL(await res.blob());
  if (mine !== turn) return URL.revokeObjectURL(url);
  audio.src = url;
  const over = new Promise((done) => { if (audio) audio.onended = audio.onpause = audio.onerror = done; });
  await audio.play();
  await over;
  URL.revokeObjectURL(url);
}
