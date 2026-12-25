<script>
  import { page } from '$app/stores';
  const issues = 'https://github.com/in03/not-a-haiku/issues/new';
  let copied = $state(false);
  const details = $derived([`Error: ${$page.status} ${$page.error?.message ?? ''}`, `Page: ${$page.url.pathname}`, `Browser: ${typeof navigator === 'undefined' ? '' : navigator.userAgent}`].join('\n'));
  const report = $derived(`${issues}?title=${encodeURIComponent(`Error: ${$page.error?.message ?? $page.status}`)}&body=${encodeURIComponent(details)}`);
  async function copy() { try { await navigator.clipboard.writeText(details); copied = true; } catch { /* it's on screen anyway */ } }
</script>

<svelte:head><title>Not working</title></svelte:head>
<main class="alone">
  {#if $page.status === 404}
    <h1>There is no page here<br />You have wandered off the path<br />Best to head back home</h1>
    <div><a class="solid" href="/">Go home</a></div>
  {:else}
    <h1>Something has gone wrong<br />The poem machine fell down<br />Try loading again</h1>
    <div><button class="solid" onclick={() => location.reload()}>Reload</button><a class="quiet" href={report} target="_blank" rel="noopener noreferrer">Report it</a><button class="quiet" onclick={copy}>{copied ? 'Copied' : 'Copy the details'}</button></div>
    <pre>{details}</pre>
  {/if}
</main>
