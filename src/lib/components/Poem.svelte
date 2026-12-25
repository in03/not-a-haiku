<script>
  import { slide } from 'svelte/transition';
  /** @type {{ poem: any, exact: boolean, todo: boolean, speaking: boolean, canSpeak: boolean, onedit: () => void, onremove: () => void, onspeak: () => void, ontick: () => void, ontag: (tag: string) => void, ontags: (tags: string[]) => void }} */
  let { poem, exact, todo, speaking, canSpeak, onedit, onremove, onspeak, ontick, ontag, ontags } = $props();
  let open = $state(false), copied = $state(false);
  const titled = $derived(poem.title && !/^untitled/i.test(poem.title));
  const done = $derived(todo && poem.status === 'done');
  const when = $derived(new Date(poem.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: new Date(poem.createdAt).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }));
  async function copy() { try { await navigator.clipboard.writeText(poem.text); copied = true; setTimeout(() => (copied = false), 1600); } catch { /* the text is right there to select */ } }
</script>

<article class:done>
  {#if titled}<h3>{poem.title}</h3>{/if}
  <button class="text" aria-expanded={open} onclick={() => { if (!getSelection()?.toString()) open = !open; }}>{poem.text}</button>
  <p class="meta">
    {#if todo}<button class="tick" role="checkbox" aria-checked={done} aria-label="Done" onclick={ontick}><i></i></button>{/if}
    <span>{when}</span>
    {#if !exact}<span>Not a haiku</span>{/if}
    {#each poem.tags ?? [] as tag (tag)}<button class="quiet tag" onclick={() => ontag(tag)}>{tag}</button>{/each}
  </p>
  {#if open}
    <div class="more" transition:slide={{ duration: 180 }}>
      {#if poem.analysis?.commentary}<p class="said">“{poem.analysis.commentary}” {poem.analysis.rating}/5</p>{/if}
      <div>
        <button class="quiet" onclick={onedit}>Edit</button>
        <button class="quiet" onclick={copy}>{copied ? 'Copied' : 'Copy'}</button>
        {#if canSpeak}<button class="quiet" onclick={onspeak}>{speaking ? 'Hush' : 'Read aloud'}</button>{/if}
        <button class="quiet" onclick={onremove}>Delete</button>
      </div>
      <label>Tags <input value={(poem.tags ?? []).join(', ')} placeholder="chores, goat" autocapitalize="none" onchange={(e) => ontags([...new Set(e.currentTarget.value.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))])} /></label>
    </div>
  {/if}
</article>

<style>
  article { min-width: 0; transition: opacity .3s; }
  .done { opacity: .5; }
  h3 { margin: 0 0 6px; font: 500 15px var(--body); color: var(--on-ground-soft); }
  .text { display: block; width: 100%; padding: 0; border: 0; background: none; text-align: left; white-space: pre-line; overflow-wrap: anywhere; font: 550 21px/1.5 var(--display); letter-spacing: -.01em; user-select: text; -webkit-user-select: text; }
  .meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0 16px; min-height: 44px; font-size: 14px; color: var(--on-ground-soft); }
  .tag { min-height: 44px; }
  .tick { width: 44px; height: 44px; margin: 0 -10px 0 -11px; border: 0; background: none; display: grid; place-items: center; }
  .tick i { width: 22px; height: 17px; border: 2px solid var(--on-ground-soft); border-radius: 52% 48% 45% 55% / 60% 55% 45% 40%; }
  .tick[aria-checked='true'] i { background: var(--on-ground-soft); }
  .more { font-size: 15px; }
  .more div { display: flex; flex-wrap: wrap; gap: 0 20px; }
  .said { color: var(--on-ground-soft); padding: 2px 0 8px; }
  label { display: flex; align-items: center; gap: 10px; color: var(--on-ground-soft); }
  input { flex: 1; min-width: 0; min-height: 44px; border: 0; border-bottom: 1px solid var(--on-ground-soft); border-radius: 0; background: none; color: var(--on-ground); font-size: 16px; }
</style>
