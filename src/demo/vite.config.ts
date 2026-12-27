import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// Separate entry point: never start the live hooks, layouts, actions or env module.
export default defineConfig({
	optimizeDeps: {
		include: ['@chrisjobando/obando-ui/svelte', '@chrisjobando/obando-ui/preview']
	},
	envDir: false,
	cacheDir: 'node_modules/.vite',
	server: {
		host: '127.0.0.1',
		port: 5312,
		strictPort: true,
		fs: { allow: ['../lib', '../app.css', '../../node_modules', '../../static'] }
	},
	plugins: [
		tailwindcss(),
		sveltekit({
			preprocess: vitePreprocess(),
			files: { src: '.', appTemplate: '../app.html', assets: '../../static' },
			csp: {
				directives: {
					'connect-src': ['self'],
					'img-src': ['self', 'data:'],
					'form-action': ['self']
				}
			},
			outDir: '../../.svelte-kit-demo'
		})
	]
});
