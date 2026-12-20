import { resolve } from 'node:path';
import { createServer } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';

// The normal dev server and production build never load this entry point.
process.env.PUBLIC_SUPABASE_URL = 'http://127.0.0.1:5399';
process.env.PUBLIC_SUPABASE_ANON_KEY = 'local-fixture';

const server = await createServer({
	configFile: false,
	envDir: false,
	cacheDir: 'node_modules/.vite-e2e',
	ssr: { noExternal: ['@supabase/ssr'] },
	server: { host: '127.0.0.1', port: 5399, strictPort: true, cors: false, hmr: false },
	plugins: [
		tailwindcss(),
		sveltekit({ preprocess: vitePreprocess(), env: { dir: 'tests' }, outDir: '.svelte-kit-e2e' }),
		{
			name: 'local-test-services',
			enforce: 'pre',
			configureServer(vite) {
				// Use Kit's SSR runner so HTTP actions and listeners share the same in-memory database.
				vite.middlewares.use('/_test', async (request, response) => {
					const database = await vite.environments.ssr.runner.import('/tests/database.mjs');
					if (request.url === '/events') return database.subscribe(response);
					if (request.url === '/claims') {
						const email = request.headers.cookie?.match(/(?:^|; )test-trainer=([^;]+)/)?.[1];
						return response.end(
							JSON.stringify(database.claimsFor(decodeURIComponent(email ?? '')))
						);
					}
					if (request.url === '/mail') return response.end(database.confirmationLink());
					response.writeHead(404).end();
				});
			},
			resolveId(id, importer, options) {
				if (id === '@supabase/ssr') {
					return resolve(options.ssr ? 'tests/database.mjs' : 'tests/browser.mjs');
				}
				if (id === '#lib/server/pokeapi.ts') return resolve('tests/pokemon.ts');
			}
		}
	]
});

await server.listen();
