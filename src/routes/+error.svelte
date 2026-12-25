<script>
  import { page } from '$app/stores';

  const issues = 'https://github.com/in03/not-a-haiku/issues/new';
  let copied = false;

  $: details = [
    `Error: ${$page.status} ${$page.error?.message ?? ''}`,
    `Page: ${$page.url.pathname}`,
    `Browser: ${typeof navigator === 'undefined' ? '' : navigator.userAgent}`
  ].join('\n');
  $: report = `${issues}?title=${encodeURIComponent(`Error: ${$page.error?.message ?? $page.status}`)}&body=${encodeURIComponent(details)}`;

  async function copy() {
    try { await navigator.clipboard.writeText(details); copied = true; } catch { /* it's on screen anyway */ }
  }
</script>

<svelte:head><title>Not working</title></svelte:head>

<div class="container mx-auto px-4 py-12 max-w-xl text-center">
  <p class="text-2xl font-semibold leading-relaxed mb-8">
    {#if $page.status === 404}
      There is no page here<br />You have wandered off the path<br />Best to head back home
    {:else}
      Something has gone wrong<br />The poem machine fell down<br />Try loading again
    {/if}
  </p>
  <div class="flex flex-wrap gap-3 justify-center mb-8">
    {#if $page.status === 404}
      <a class="btn btn-primary" href="/">Go home</a>
    {:else}
      <button class="btn btn-primary" on:click={() => location.reload()}>Reload</button>
      <a class="btn btn-ghost" href={report} target="_blank" rel="noopener noreferrer">Report it</a>
      <button class="btn btn-ghost" on:click={copy}>{copied ? 'Copied' : 'Copy the details'}</button>
    {/if}
  </div>
  {#if $page.status !== 404}<pre class="text-left text-xs whitespace-pre-wrap break-words opacity-70">{details}</pre>{/if}
</div>
