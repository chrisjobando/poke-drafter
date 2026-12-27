import { resolve } from 'node:path';
import { createServer } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';

// The normal dev server and production build never load this entry point.
const preview = process.argv.includes('--preview');
const port = preview ? 5312 : 5399;
const origin = `http://127.0.0.1:${port}`;
process.env.PUBLIC_LOCAL_PREVIEW = String(preview);
process.env.PUBLIC_SUPABASE_URL = origin;
process.env.PUBLIC_SUPABASE_ANON_KEY = 'local-fixture';

const server = await createServer({
	optimizeDeps: {
		include: ['@chrisjobando/obando-ui/svelte', '@chrisjobando/obando-ui/preview']
	},
	configFile: false,
	envDir: false,
	cacheDir: preview ? 'node_modules/.vite-preview' : 'node_modules/.vite-e2e',
	ssr: { noExternal: ['@supabase/ssr'] },
	server: { host: '127.0.0.1', port, strictPort: true, cors: false, hmr: false },
	plugins: [
		tailwindcss(),
		sveltekit({
			preprocess: vitePreprocess(),
			env: { dir: 'tests' },
			outDir: preview ? '.svelte-kit-preview' : '.svelte-kit-e2e'
		}),
		{
			name: 'local-test-services',
			enforce: 'pre',
			configureServer(vite) {
				if (preview) {
					vite.middlewares.use(async (request, response, next) => {
						try {
							const fixtures = await vite.environments.ssr.runner.import('/tests/preview.mjs');
							await fixtures.seedPreview();
							const url = new URL(request.url, origin);
							if (!url.pathname.startsWith('/_preview')) return next();
							response.setHeader('Content-Type', 'application/json');
							response.setHeader('Cache-Control', 'no-store');
							const trainer = fixtures.trainerFromCookie(request.headers.cookie);
							if (request.method === 'GET' && url.pathname === '/_preview/state') {
								const state = await fixtures.previewState(trainer, {
									series: url.searchParams.get('series'),
									gym: url.searchParams.get('gym')
								});
								return response.end(JSON.stringify(state));
							}
							if (request.method !== 'POST' || url.pathname !== '/_preview') {
								return response.writeHead(404).end(JSON.stringify({ message: 'Not found.' }));
							}
							if (
								request.headers.origin !== origin ||
								request.headers['content-type']?.split(';')[0] !== 'application/json'
							) {
								return response
									.writeHead(403)
									.end(JSON.stringify({ message: 'Use the local preview controls.' }));
							}
							let body = '';
							for await (const chunk of request) {
								body += chunk;
								if (body.length > 4096) {
									throw new fixtures.PreviewError(413, 'Preview command is too large.');
								}
							}
							let input;
							try {
								input = JSON.parse(body);
							} catch {
								throw new fixtures.PreviewError(400, 'Invalid preview command JSON.');
							}
							const result = await fixtures.previewCommand(trainer, input);
							if (result.trainer) {
								response.setHeader(
									'Set-Cookie',
									result.trainer === 'guest'
										? 'test-trainer=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'
										: `test-trainer=${result.trainer}@example.invalid; Path=/; HttpOnly; SameSite=Strict`
								);
							}
							response.end(JSON.stringify(result));
						} catch (error) {
							console.error('Local preview request failed', error);
							response
								.writeHead(error.status ?? 500, { 'Content-Type': 'application/json' })
								.end(JSON.stringify({ message: error.message }));
						}
					});
				}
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
