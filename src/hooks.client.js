// SvelteKit swaps every unexpected error for "Internal Error". Show what really happened, so a bug report is worth something.
/** @type {import('@sveltejs/kit').HandleClientError} */
export function handleError({ error, status, message }) {
  console.error(error);
  return { message: status === 404 ? message : error instanceof Error ? `${error.name}: ${error.message}` : String(error) };
}
