<script>
  import { onMount } from 'svelte';
  import { fade } from 'svelte/transition';
  import { flip } from 'svelte/animate';
  import Land from '$lib/components/Land.svelte';
  import Write from '$lib/components/Write.svelte';
  import Poem from '$lib/components/Poem.svelte';
  import Settings from '$lib/components/Settings.svelte';
  import { poemTypes, guessType, withArticle } from '$lib/poemTypes.js';
  import { countLine, isExact } from '$lib/syllables.js';
  import { haikuStore } from '$lib/stores/haiku-db.js';
  import { settingsStore } from '$lib/stores/settings.js';
  import { authStore } from '$lib/stores/auth.js';
  import { sync, syncSoon } from '$lib/sync.js';
  import { examples } from '$lib/examples.js';
  import { speak, hush } from '$lib/speak.js';

  /** @typedef {{ text: string, form: string, editing: any }} Draft */
  /** @returns {Partial<Draft>} */
  const saved = () => { try { return JSON.parse(localStorage.getItem('draft') ?? '{}'); } catch { return {}; } };

  const start = saved();
  let text = $state(start.text ?? ''), form = $state(start.form ?? $settingsStore.poemType), editing = $state(start.editing ?? null);
  let falling = $state(0), landing = $state(false), search = $state(''), speaking = $state(''), ready = $state(false);
  /** @type {{ words: string, undo?: () => void } | null} */
  let note = $state(null);
  /** @type {Draft | null} */
  let aside = null; // what you were writing before you hit Edit
  /** @type {Write} */ let write;
  /** @type {Settings} */ let settings;
  /** @type {ReturnType<typeof setTimeout> | undefined} */ let noteTimer;

  const type = $derived(poemTypes[form] ?? poemTypes.haiku);
  const goal = $derived(type.syllables);
  let example = $state(-1); // which one is showing
  const ghost = $derived(form === 'haiku' ? (examples[example] ?? '') : '');
  const inspire = () => { example = example < 0 ? Math.floor(Math.random() * examples.length) : (example + 1) % examples.length; };
  $effect(() => { if (text) example = -1; });
  const exact = $derived(isExact(text, goal));
  const progress = $derived.by(() => { const l = text.split('\n'); return goal.reduce((n, g, i) => n + Math.min(g, countLine(l[i] ?? '')), 0) / goal.reduce((a, b) => a + b); });
  const poems = $derived.by(() => {
    const q = search.trim().toLowerCase(), all = /** @type {any[]} */ ($haikuStore);
    const some = q ? all.filter((p) => [p.title, p.text, ...(p.tags ?? [])].some((s) => s?.toLowerCase().includes(q))) : [...all];
    return some.sort((a, b) => b.createdAt - a.createdAt);
  });

  $effect(() => { const d = JSON.stringify({ text, form, editing }); try { localStorage.setItem('draft', d); } catch { /* private window */ } });

  /** @param {string} words @param {() => void} [undo] */
  function say(words, undo) { note = { words, undo }; clearTimeout(noteTimer); noteTimer = setTimeout(() => (note = null), undo ? 8000 : 3500); }
  /** @param {string} key */
  function choose(key) { form = key; if (!editing) settingsStore.update((s) => ({ ...s, poemType: key })); write.focus(); }

  async function keep() {
    if (!text.trim() || landing) return;
    const body = text.trim(), lines = body.split('\n').filter((l) => l.trim()), perfect = exact;
    try {
      if (editing) await haikuStore.update(editing.id, { text: body, lines, form });
      else await haikuStore.create({ title: '', text: body, lines, form, tags: [] });
    } catch { say('Couldn’t save that one. It’s still here, so copy it somewhere safe.'); return; }
    syncSoon();
    landing = true;
    if (perfect && $settingsStore.enableConfetti) falling++;
    await write.fall();
    say(perfect ? `That’s ${withArticle(type.name.toLowerCase())}.` : `Not ${withArticle(type.name.toLowerCase())}. Kept anyway.`);
    putDown();
    landing = false;
  }
  function putDown() {
    editing = null; text = aside?.text ?? ''; form = aside?.form ?? $settingsStore.poemType; aside = null;
  }
  /** @param {any} poem */
  function edit(poem) {
    if (!editing && text.trim()) aside = { text, form, editing: null };
    editing = { id: poem.id, createdAt: poem.createdAt }; form = poem.form ?? guessType(poem.text, countLine); text = poem.text;
    scrollTo({ top: 0 }); write.focus();
  }
  /** @param {any} poem */
  async function remove(poem) {
    if (speaking === poem.id) hush();
    if (editing?.id === poem.id) putDown();
    const copy = $state.snapshot(poem);
    await haikuStore.delete(poem.id); syncSoon();
    say('Deleted.', async () => { note = null; await haikuStore.restore(copy); syncSoon(); });
  }
  /** @param {any} poem */
  async function read(poem) {
    if (speaking === poem.id) { hush(); speaking = ''; return; }
    speaking = poem.id;
    try { await speak(poem.text, $settingsStore.elevenlabsApiKey.trim(), $settingsStore.ttsPauseDuration); }
    catch (e) { say(e instanceof Error && /ElevenLabs/.test(e.message) ? e.message : 'Couldn’t reach ElevenLabs.'); }
    if (speaking === poem.id) speaking = '';
  }
  /** @param {any} poem @param {object} change */
  const change = (poem, change) => haikuStore.update(poem.id, change).then(syncSoon);

  onMount(() => {
    haikuStore.load().catch(() => say('Couldn’t open your saved poems.')).finally(() => (ready = true));
    authStore.init().then(sync);
    const back = () => { if (!document.hidden) syncSoon(); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  });
</script>

<svelte:head><title>Not {withArticle(type.name)}</title></svelte:head>

<section class="sky">
  <Land progress={landing ? 1 : progress} kept={$haikuStore.length} {falling} />
  <header>
    <h1>Not {withArticle(type.name)}</h1>
    <label class="form"><span class="sr">Kind of poem</span>
      <select value={form} onchange={(e) => choose(e.currentTarget.value)}>
        {#each Object.entries(poemTypes) as [key, t] (key)}<option value={key}>{t.name}, {t.shape}</option>{/each}
      </select>
      <span aria-hidden="true">{type.shape}</span>
    </label>
    <button class="quiet" onclick={() => settings.open()}>Settings</button>
  </header>
  <main>
    <Write bind:this={write} bind:text {goal} {ghost} onkeep={keep} />
    <div class="acts">
      {#if text.trim() && !landing}
        <button class={exact ? 'solid' : 'quiet'} onclick={keep} in:fade={{ duration: 200 }}>{exact ? 'Keep' : 'Keep it anyway'}</button>
      {/if}
      {#if form === 'haiku' && !text && !editing && !landing}
        <button class="quiet inspire" onpointerdown={(e) => e.preventDefault()} onclick={inspire}>{example < 0 ? 'Need inspiration?' : 'Another'}</button>
      {/if}
      {#if editing && !landing}<button class="quiet" onclick={putDown}>Never mind</button>{/if}
    </div>
  </main>
  {#if $haikuStore.length}<a class="quiet down" href="#kept">{$haikuStore.length} kept</a>{/if}
</section>

<section class="ground" id="kept" aria-label="Poems you’ve kept">
  {#if $haikuStore.length > 5}<input type="search" placeholder="Search" aria-label="Search your poems" bind:value={search} />{/if}
  {#if poems.length}
    <div class="poems">
      {#each poems as poem (poem.id)}
        <div animate:flip={{ duration: 350 }}>
          <Poem {poem} exact={isExact(poem.text, (poemTypes[poem.form] ?? poemTypes[guessType(poem.text, countLine)]).syllables)} speaking={speaking === poem.id} canSpeak={!!$settingsStore.elevenlabsApiKey.trim()}
            onedit={() => edit(poem)} onremove={() => remove(poem)} onspeak={() => read(poem)} ontag={(t) => (search = t)}
            ontags={(tags) => change(poem, { tags })} />
        </div>
      {/each}
    </div>
  {:else if ready}
    <p class="none">{#if search}Nothing by that name<br /><button class="quiet" onclick={() => (search = '')}>Clear the search</button>{:else}The poems you keep<br />settle down here in the ground,<br />the oldest deepest.{/if}</p>
  {/if}
  <footer>Made by <a href="https://calebtrevatt.com">Caleb Trevatt</a>. <a href="https://github.com/in03/not-a-haiku">Code</a></footer>
</section>

<Settings bind:this={settings} />
<div class="note" role="status">{#if note}<p transition:fade={{ duration: 200 }}>{note.words}{#if note.undo}<button class="quiet" onclick={note.undo}>Undo</button>{/if}</p>{/if}</div>

<style>
  .sky { --side: max(22px, env(safe-area-inset-left), env(safe-area-inset-right), calc(50vw - 460px)); position: relative; min-height: 100svh; display: flex; flex-direction: column; padding: env(safe-area-inset-top) var(--side) min(30svh, 300px); background: linear-gradient(var(--sky), var(--sky-low) 75%); overflow: hidden; }
  header { position: relative; display: flex; align-items: center; gap: 20px; min-height: 64px; }
  h1 { flex: 1; font: 650 18px var(--display); letter-spacing: -.01em; white-space: nowrap; }
  .form { position: relative; display: inline-flex; align-items: center; min-height: 44px; white-space: nowrap; color: var(--soft); }
  .form select { position: absolute; inset: 0; width: 100%; opacity: 0; font-size: 16px; cursor: pointer; }
  .form span[aria-hidden] { text-decoration: underline; text-underline-offset: 4px; text-decoration-color: var(--off); }
  .form:focus-within { outline: 2px solid; outline-offset: 3px; border-radius: 6px; }
  header .quiet { color: var(--soft); }
  main { position: relative; padding-top: clamp(16px, 9svh, 110px); }
  .acts { display: flex; align-items: center; gap: 22px; min-height: 48px; margin-top: 18px; }
  .inspire { color: var(--soft); }
  .down { position: absolute; bottom: 4px; left: 50%; translate: -50%; color: var(--on-ground-soft); }
  .ground { padding: 40px max(22px, env(safe-area-inset-left), calc(50vw - 460px)) calc(28px + env(safe-area-inset-bottom)); background: linear-gradient(var(--ground), var(--ground-low) 900px); color: var(--on-ground); }
  .ground input { width: 100%; max-width: 420px; min-height: 48px; margin-bottom: 40px; padding: 0; border: 0; border-bottom: 1px solid var(--on-ground-soft); border-radius: 0; background: none; font-size: 18px; appearance: none; -webkit-appearance: none; }
  .ground input::placeholder { color: var(--on-ground-soft); opacity: 1; }
  .poems { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr)); gap: 44px 56px; align-items: start; }
  .none { font: 550 clamp(17px, 5vw, 21px)/1.5 var(--display); color: var(--on-ground-soft); padding-block: 12px 40px; }
  footer { margin-top: 90px; font-size: 14px; color: var(--on-ground-soft); }
  .note { position: fixed; inset: auto 16px calc(20px + env(safe-area-inset-bottom)); display: grid; justify-items: center; pointer-events: none; z-index: 5; }
  .note p { display: flex; align-items: center; gap: 16px; min-height: 48px; padding: 0 20px; border-radius: 24px 22px 25px 21px / 23px 25px 22px 24px; background: var(--on-ground); color: #1b2a24; font-weight: 550; pointer-events: auto; }
</style>
