import { render } from 'svelte/server';
import { expect, it, vi } from 'vitest';
import ErrorPage from './+error.svelte';

const page = vi.hoisted(() => ({
	get status() {
		return this.error?.status;
	},
	error: null as App.Error | null,
	route: { id: '/(app)/series' },
	url: new URL('https://example.org/series?/create&invite=keep-me&token=discard-me')
}));

vi.mock('$app/state', () => ({ page }));
vi.mock('$app/paths', () => ({ resolve: () => '/series' }));

it('offers a native read-only reload without repeating the failed form action', async () => {
	page.error = { status: 500, message: 'Could not load your series.', referenceId: 'request-123' };
	const { body } = await render(ErrorPage);
	expect(body).toContain('role="alert"');
	expect(body).toContain('request-123');
	expect(body).toMatch(/<form [^>]*method="GET"[^>]*data-sveltekit-reload/);
	expect(body).toContain('name="invite" value="keep-me"');
	expect(body).not.toContain('/create');
	expect(body).not.toContain('discard-me');
	expect(body).toContain('type="submit"');
});

it('keeps the missing-series recovery path without suggesting a reload', async () => {
	page.error = { status: 404, message: 'Series not found.' };
	const { body } = await render(ErrorPage);
	expect(body).toContain('Series not found.');
	expect(body).toContain('href="/series"');
	expect(body).not.toContain('Error reference');
	expect(body).not.toContain('<form');
});
