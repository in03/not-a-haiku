<script>
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { goto } from '$app/navigation';
  import { authStore } from '$lib/stores/auth.js';
  import { exchangeCodeForToken, getGitHubUser } from '$lib/auth/github.js';
  
  let status = 'processing'; // 'processing', 'success', 'error'
  let message = 'Signing you in…';
  /** @type {string | null} */
  let error = null;
  
  onMount(async () => {
    try {
      // Get code and state from URL parameters
      const code = $page.url.searchParams.get('code');
      const state = $page.url.searchParams.get('state');
      const errorParam = $page.url.searchParams.get('error');
      
      // Check for OAuth errors
      if (errorParam) {
        throw new Error(`GitHub OAuth error: ${errorParam}`);
      }
      
      if (!code || !state) {
        throw new Error('Missing authorization code or state parameter');
      }
      
      authStore.setLoading(true);
      
      // Exchange code for token
      const tokenResult = /** @type {any} */ (await exchangeCodeForToken(code, state));
      
      if (tokenResult.error) {
        throw new Error(tokenResult.error);
      }
      
      if (!tokenResult.access_token || !tokenResult.user) {
        throw new Error('Invalid token exchange response');
      }
      
      // Store authentication data
      authStore.setUser(tokenResult.access_token, tokenResult.user);
      
      status = 'success';
      message = `Welcome, ${tokenResult.user.name || tokenResult.user.login}!`;
      
      // Redirect to home page after success
      setTimeout(() => {
        goto('/', { replaceState: true });
      }, 1200);
      
    } catch (err) {
      console.error('OAuth callback error:', err);
      const errorObj = err instanceof Error ? err : new Error(String(err));
      status = 'error';
      error = errorObj.message;
      authStore.setError(errorObj.message);
    }
  });
</script>

<svelte:head><title>Signing in</title></svelte:head>
<main class="alone">
  <h1>{#if status === 'error'}That sign-in didn’t work.{:else}{message}{/if}</h1>
  {#if error}<pre>{error}</pre>{/if}
  {#if status !== 'processing'}<div><a class="solid" href="/">Back to the poems</a></div>{/if}
</main>
