import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5399';

export default defineConfig({
	testDir: 'tests',
	testMatch: '**/*.e2e.ts',
	use: { baseURL, reducedMotion: 'reduce' },
	webServer: {
		command: 'node tests/serve.mjs',
		url: `${baseURL}/auth/signin`,
		reuseExistingServer: false
	}
});
