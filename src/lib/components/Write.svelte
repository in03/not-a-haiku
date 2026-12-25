<script>
  import { onMount, tick } from 'svelte';
  import { countLine, flow } from '$lib/syllables.js';

  /**
   * One text box for the whole poem, so typing, selecting, undo and backspace all work the way your phone expects.
   * A copy of the text sits behind it, invisible, to know where to lay each line's stones.
   * @type {{ text: string, goal: number[], hint: string[], onkeep: () => void }}
   */
  let { text = $bindable(), goal, hint, onkeep } = $props();
  /** @type {HTMLTextAreaElement} */
  let box;
  /** @type {HTMLDivElement} */
  let copy;
  let paused = $state(true), leaving = $state(false);
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  let before = '';

  const lines = $derived.by(() => {
    const all = text.split('\n');
    return Array.from({ length: Math.max(goal.length, all.length) }, (_, i) => {
      const said = all[i] ?? '', n = countLine(said), want = goal[i] ?? 0;
      // half a word can look too long for a moment, so only say so once it's finished
      const sure = i < all.length - 1 || paused || /\s$/.test(said);
      return { said, n, want, stones: Math.max(want, sure ? n : Math.min(n, want)) };
    });
  });

  /** @param {boolean} deleting */
  function tidy(deleting) {
    let v = box.value;
    const end = box.selectionStart === v.length && box.selectionEnd === v.length;
    if (end && !deleting) {
      // the line already broke by itself, so a space or Enter out of habit has nothing left to do
      if (v === before + '\n' && before.endsWith('\n')) v = before;
      v = v.replace(/\n[^\S\n]+/g, '\n');
      while (v.endsWith('\n') && v.split('\n').length > goal.length) v = v.slice(0, -1);
      v = flow(v, goal);
      if (v !== box.value) { box.value = v; box.setSelectionRange(v.length, v.length); }
    }
    text = before = v;
    paused = false; clearTimeout(timer); timer = setTimeout(() => (paused = true), 700);
  }
  /** @param {Event} e */
  function oninput(e) {
    const { isComposing, inputType } = /** @type {InputEvent} */ (e);
    if (isComposing) { text = box.value; paused = false; return; } // Android is still deciding on the word. compositionend comes next
    tidy(!!inputType?.startsWith('delete') || !!inputType?.startsWith('history'));
  }
  /** @param {KeyboardEvent} e */
  function onkeydown(e) { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); onkeep(); } }

  $effect(() => { if (box.value !== text) { box.value = text; before = text; paused = true; } });
  // the copy decides the height, unless this browser wraps the box differently
  const fit = () => { if (!box) return; box.style.height = '0'; box.style.height = `${Math.max(copy.offsetHeight, box.scrollHeight)}px`; };
  $effect(() => { text; goal; tick().then(fit); });
  onMount(() => { document.fonts?.ready.then(fit); if (matchMedia('(pointer: fine)').matches) setTimeout(() => box?.focus({ preventScroll: true }), 50); /* after SvelteKit has finished resetting focus */ });

  export const focus = () => { box.focus(); box.setSelectionRange(text.length, text.length); };
  /** Let the stones go. Resolves once they've landed. */
  export async function fall() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    box.blur(); leaving = true;
    const drops = [...copy.querySelectorAll('i')].map((s, i) => s.animate(
      [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.8 }, { transform: `translate(${Math.sin(i * 9) * 26}px, ${innerHeight - s.getBoundingClientRect().top - 40}px) rotate(${Math.sin(i * 5) * 200}deg)`, opacity: 0 }],
      { duration: 900, delay: i * 28, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }).finished);
    await Promise.race([Promise.allSettled(drops), new Promise((r) => setTimeout(r, 2500))]);
    copy.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    leaving = false;
  }
</script>

<svelte:window onresize={fit} />
<div class="write" class:long={goal.length > 5} class:leaving>
  <div class="copy" bind:this={copy} aria-hidden="true">
    {#each lines as { said, n, want, stones }, i (i)}
      <p><span class:hint={!text}>{(text ? said : hint[i]) || '\u200b'}</span><b>{#each { length: stones } as _, s (s)}<i class:on={s < n} class:over={s >= want}></i>{/each}</b></p>
    {/each}
  </div>
  <textarea bind:this={box} rows="1" aria-label="Your poem" aria-describedby="count" autocapitalize="sentences" autocomplete="off" {oninput} oncompositionend={() => setTimeout(() => tidy(false))} {onkeydown}></textarea>
  <p class="sr" id="count">{lines.map((l, i) => `Line ${i + 1}: ${l.n} of ${l.want} syllables`).join('. ')}</p>
</div>

<style>
  .write { position: relative; --size: clamp(25px, 6.7vw, 42px); }
  .long { --size: clamp(20px, 5vw, 27px); }
  .copy, textarea { display: block; width: 100%; margin: 0; padding: 0; border: 0; font: 600 var(--size)/2.05 var(--display); letter-spacing: -.015em; white-space: pre-wrap; overflow-wrap: break-word; }
  textarea { position: absolute; inset: 0; resize: none; overflow: hidden; background: none; color: var(--ink); caret-color: var(--over); outline: none; border-radius: 0; -webkit-appearance: none; appearance: none; transition: opacity .5s; }
  .leaving textarea { opacity: 0; }
  p { position: relative; }
  span { color: transparent; }
  .hint { color: var(--soft); opacity: .62; }
  b { position: absolute; left: 1px; bottom: calc(var(--size) * .1); display: flex; gap: calc(var(--size) * .2); }
  i { width: calc(var(--size) * .36); height: calc(var(--size) * .25); border-radius: 52% 48% 45% 55% / 60% 55% 45% 40%; background: var(--off); transition: background .25s, transform .45s cubic-bezier(.3, 1.9, .5, 1); transform: scale(.8); }
  i:nth-child(3n + 2) { border-radius: 46% 54% 56% 44% / 48% 62% 38% 52%; rotate: 4deg; }
  i:nth-child(4n + 3) { border-radius: 58% 42% 48% 52% / 55% 45% 55% 45%; rotate: -5deg; }
  .on { background: var(--s1); transform: none; }
  .on:nth-child(2n) { background: var(--s2); }
  .on:nth-child(3n) { background: var(--s3); }
  .on:nth-child(5n + 4) { background: var(--s4); }
  .over:nth-child(n) { background: var(--over); transform: translateY(-3px) rotate(14deg); }
</style>
