<script>
  import { settingsStore } from '$lib/stores/settings.js';
  import { authStore } from '$lib/stores/auth.js';
  import { sync, syncStatus } from '$lib/sync.js';
  import { getGitHubAuthUrl, generateState, isOAuthAvailable } from '$lib/auth/github.js';
  /** @type {HTMLDialogElement} */
  let dialog;
  let trouble = $state('');
  export const open = () => dialog.showModal();
  function signIn() {
    if (!isOAuthAvailable) { trouble = 'Sign-in isn’t set up on this copy of the app.'; return; }
    const state = generateState();
    sessionStorage.setItem('oauth_state', state);
    location.href = getGitHubAuthUrl(state);
  }
  const user = $derived(/** @type {any} */ ($authStore.user));
</script>

<dialog bind:this={dialog} aria-labelledby="settings" onclick={(e) => { if (e.target === dialog) dialog.close(); }}>
  <form method="dialog">
    <header><h2 id="settings">Settings</h2><button class="quiet">Close</button></header>
    <label class="row"><span>Tick poems off<small>For when they’re really a to-do list.</small></span><input type="checkbox" bind:checked={$settingsStore.enableTaskTracking} /></label>
    <label class="row"><span>Falling leaves<small>When a poem lands.</small></span><input type="checkbox" bind:checked={$settingsStore.enableConfetti} /></label>
    <div class="row">
      {#if $authStore.isAuthenticated}
        <span>Signed in as {user?.login}<small>{{ idle: 'Poems sync to a private gist.', busy: 'Syncing…', done: 'Synced just now.', failed: 'Couldn’t sync. Your poems are safe on this device.' }[$syncStatus.state]}</small></span>
        <span class="acts"><button type="button" class="quiet" onclick={sync}>Sync</button><button type="button" class="quiet" onclick={() => authStore.signOut()}>Sign out</button></span>
      {:else}
        <span>Sync with GitHub<small>{trouble || 'Keeps your poems in a private gist.'}</small></span>
        <button type="button" class="quiet" onclick={signIn}>Sign in</button>
      {/if}
    </div>
    <label class="key"><span>ElevenLabs key<small>Lets it read poems aloud. Stays on this device.</small></span><input type="password" autocomplete="off" placeholder="sk_…" bind:value={$settingsStore.elevenlabsApiKey} /></label>
  </form>
</dialog>

<style>
  dialog { width: min(440px, calc(100vw - 32px)); max-height: calc(100dvh - 32px); padding: 0; border: 0; border-radius: 26px 22px 28px 20px / 22px 27px 21px 26px; background: var(--sky-low); color: var(--ink); }
  dialog::backdrop { background: rgb(15 24 20 / .55); }
  form { padding: 20px 24px 24px; }
  header, .row { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
  h2 { font: 600 24px var(--display); letter-spacing: -.015em; }
  .row, .key { padding: 13px 0; }
  .row > span:first-child { min-width: 0; }
  small { display: block; font-size: 14px; color: var(--soft); }
  .acts { display: flex; gap: 18px; flex: none; }
  input[type='checkbox'] { flex: none; width: 50px; height: 30px; margin: 0; appearance: none; -webkit-appearance: none; border-radius: 15px; background: var(--off); cursor: pointer; transition: background .2s; }
  input[type='checkbox']::before { content: ''; display: block; width: 24px; height: 22px; margin: 4px; border-radius: 52% 48% 45% 55% / 60% 55% 45% 40%; background: var(--sky-low); transition: transform .25s; }
  input[type='checkbox']:checked { background: var(--s1); }
  input[type='checkbox']:checked::before { transform: translateX(18px); }
  .key { display: grid; gap: 8px; }
  .key input { width: 100%; min-height: 46px; padding: 0 14px; border: 1.5px solid var(--off); border-radius: 12px; background: none; font-size: 16px; }
</style>
