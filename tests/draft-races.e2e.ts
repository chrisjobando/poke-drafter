import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, url: string) {
	await page.goto(url);
	await expect(page.getByLabel('Preview size')).toHaveText(/× [1-9]/);
}

async function signIn(page: Page, name: string) {
	await open(page, '/auth/signin');
	await page.getByLabel('Email address').fill(`${name}@example.invalid`);
	await page.getByLabel('Password', { exact: true }).fill(crypto.randomUUID());
	await page.getByRole('button', { name: 'Sign in', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'My series' })).toBeVisible();
}

async function start(host: Page, guest: Page) {
	await Promise.all([signIn(host, 'dex'), signIn(guest, 'eve')]);
	if (!(await host.getByLabel('Series name').isVisible()))
		await host.getByRole('button', { name: 'Host a series', exact: true }).click();
	await host.getByLabel('Series name').fill('Draft races');
	await host.getByRole('button', { name: 'Create series', exact: true }).click();
	await expect(host.getByLabel('Group invite link')).toBeVisible();
	await open(guest, await host.getByLabel('Group invite link').inputValue());
	await guest.getByRole('button', { name: 'Join series', exact: true }).click();
	await expect(host.getByRole('heading', { name: 'Trainers (2)' })).toBeVisible();
	await host.getByLabel('Gym name', { exact: true }).fill('Race gym');
	await host.getByRole('button', { name: 'Start gym', exact: true }).click();
	await guest.getByRole('link', { name: /Make your pick|Open live draft/ }).click();
	const turn = (page: Page) => page.locator('.board-banner [role=status]');
	await expect(turn(host)).toContainText(/Your pick|is picking/);
	await expect(turn(guest)).toContainText(/Your pick|is picking/);
	// Starting order is randomized by the real database fixture.
	return (await turn(host).innerText()).includes('is picking') ? [guest, host] : [host, guest];
}

async function preview(page: Page, name: string) {
	await expect(page.getByLabel('Search by name or #')).toBeEnabled();
	await page.getByLabel('Search by name or #').fill(name);
	await page
		.getByRole('form', { name: 'Search matches' })
		.getByRole('button', { name, exact: true })
		.click();
	await expect(page.getByRole('button', { name: `Draft ${name}`, exact: true })).toBeEnabled();
}

async function pick(page: Page, name: string) {
	await preview(page, name);
	await page.getByRole('button', { name: `Draft ${name}`, exact: true }).click();
	await expect(page.locator(`li[data-pick="${name}"]`)).toBeVisible();
}

test('the authoritative snake turn unlocks before the old POST and stale callbacks preserve a newer submission', async ({
	page: host,
	browser,
	baseURL
}) => {
	const guest = await browser.newPage({ baseURL, reducedMotion: 'reduce' });
	const oldReply = Promise.withResolvers<void>();
	const nextRequest = Promise.withResolvers<void>();
	const nextReply = Promise.withResolvers<void>();
	const nextBoard = Promise.withResolvers<void>();
	try {
		const [first, second] = await start(host, guest);
		await pick(first, 'Bulbasaur');
		await second.route(
			/\?\/draftPokemon$/,
			async (route) => {
				const response = await route.fetch();
				await oldReply.promise;
				await route.fulfill({ response });
			},
			{ times: 1 }
		);
		await pick(second, 'Charmander');
		await expect(second.locator('.board-banner [role=status]')).toContainText('Your pick again');
		await expect(second.getByRole('button', { name: 'Browse', exact: true })).toBeEnabled();
		await preview(second, 'Squirtle');
		await second.route(
			(url) => url.pathname.endsWith('/__data.json'),
			async (route) => {
				const response = await route.fetch();
				await nextBoard.promise;
				await route.fulfill({ response });
			}
		);
		await second.route(
			/\?\/draftPokemon$/,
			async (route) => {
				const response = await route.fetch();
				nextRequest.resolve();
				await nextReply.promise;
				await route.fulfill({ response });
			},
			{ times: 1 }
		);
		await second.getByRole('button', { name: 'Draft Squirtle', exact: true }).click();
		await nextRequest.promise;
		await expect(second.locator('.party li[data-pick]')).toHaveCount(2);
		const oldResponse = second.waitForResponse(
			(response) => new URL(response.url()).search === '?/draftPokemon'
		);
		oldReply.resolve();
		const old = await oldResponse;
		expect(old.status()).toBe(200);
		await expect(second.getByRole('button', { name: 'Drafting…', exact: true })).toBeDisabled();
		await expect(second.getByLabel('Search by name or #')).toBeDisabled();
		await expect(
			second.locator('form[action$="?/draftPokemon"] input[name="pokemon_name"]')
		).toHaveValue(/squirtle/i);
		nextReply.resolve();
		nextBoard.resolve();
		await expect(second.locator('li[data-pick="Squirtle"]')).toBeVisible();
		await expect(second.locator('.party li[data-pick]')).toHaveCount(3);
		expect(await second.pageErrors()).toEqual([]);
	} finally {
		oldReply.resolve();
		nextReply.resolve();
		nextBoard.resolve();
		await guest.close();
	}
});

test('a settled held reply does not relock the same Pokédex after a coalesced pause undo and resume', async ({
	page: host,
	browser,
	baseURL
}) => {
	const guest = await browser.newPage({ baseURL, reducedMotion: 'reduce' });
	const oldReply = Promise.withResolvers<void>();
	const boardRead = Promise.withResolvers<void>();
	const resumedBoard = Promise.withResolvers<void>();
	try {
		const [first, second] = await start(host, guest);
		await pick(first, 'Bulbasaur');
		await second.route(
			/\?\/draftPokemon$/,
			async (route) => {
				const response = await route.fetch();
				await oldReply.promise;
				await route.fulfill({ response });
			},
			{ times: 1 }
		);
		await pick(second, 'Charmander');
		await expect(second.locator('.board-banner [role=status]')).toContainText('Your pick again');
		await preview(second, 'Squirtle');
		const oldResponse = second.waitForResponse(
			(response) => new URL(response.url()).search === '?/draftPokemon'
		);
		oldReply.resolve();
		expect((await oldResponse).status()).toBe(200);
		await expect(second.getByRole('button', { name: 'Draft Squirtle', exact: true })).toBeEnabled();
		await second
			.locator('.dex')
			.evaluate((node) => node.setAttribute('data-lifecycle-probe', 'same'));

		// Keep this component mounted: a reconnect may coalesce all three host changes.
		// Otherwise rendering the paused snapshot would remount it and hide the lifecycle bug.
		await second.route(
			(url) => url.pathname.endsWith('/__data.json'),
			async (route) => {
				await route.fetch();
				boardRead.resolve();
				await resumedBoard.promise;
				const response = await route.fetch();
				await route.fulfill({ response });
			}
		);
		let revision = Number(
			await second.locator('form[action$="?/draftPokemon"] input[name="revision"]').inputValue()
		);
		async function control(command: string) {
			const response = await host.request.post(`${host.url()}?/control`, {
				headers: { accept: 'application/json', 'x-sveltekit-action': 'true' },
				form: { revision, command }
			});
			expect(response.status()).toBe(200);
			const result = await response.json();
			expect(result.type).toBe('success');
			const data = JSON.parse(result.data);
			revision = data[data[0].revision];
		}
		await control('pause');
		await boardRead.promise;
		await control('undo');
		await control('resume');
		resumedBoard.resolve();
		await expect(second.locator('.party li[data-pick]')).toHaveCount(1);
		await expect(second.locator('.dex')).toHaveAttribute('data-lifecycle-probe', 'same');
		await expect(second.getByLabel('Search by name or #')).toBeEnabled();
		await expect(second.getByRole('button', { name: 'Browse', exact: true })).toBeEnabled();
		await preview(second, 'Charmander');
		await second.getByRole('button', { name: 'Draft Charmander', exact: true }).click();
		await expect(second.locator('li[data-pick="Charmander"]')).toBeVisible();
		await expect(second.locator('.party li[data-pick]')).toHaveCount(2);
		expect(await second.pageErrors()).toEqual([]);
	} finally {
		oldReply.resolve();
		resumedBoard.resolve();
		await guest.close();
	}
});

test('a phone shows an uncertain pick and refresh instruction after the details drawer closes', async ({
	page: host,
	browser,
	baseURL
}) => {
	const guest = await browser.newPage({ baseURL, reducedMotion: 'reduce' });
	const request = Promise.withResolvers<void>();
	const reset = Promise.withResolvers<void>();
	try {
		const [first, second] = await start(host, guest);
		await pick(first, 'Bulbasaur');
		await pick(second, 'Charmander');
		await second.getByRole('button', { name: 'Mobile', exact: true }).click();
		await expect(second.getByLabel('Preview size')).toHaveText(/^390 × 668/);
		await preview(second, 'Squirtle');
		await second.route(
			/\?\/draftPokemon$/,
			async (route) => {
				request.resolve();
				await reset.promise;
				await route.abort('connectionreset');
			},
			{ times: 1 }
		);
		await second.getByRole('button', { name: 'Draft Squirtle', exact: true }).click();
		await request.promise;
		await second
			.getByRole('dialog', { name: 'Pokémon details' })
			.getByRole('button', { name: 'Close', exact: true })
			.click();
		reset.resolve();
		await expect(second.getByRole('dialog', { name: 'Pokémon details' })).not.toBeVisible();
		await expect(
			second
				.locator('.dex-controls')
				.getByText('Could not confirm your pick. Refresh the board before trying again.', {
					exact: true
				})
		).toBeVisible();
		await expect(
			second.getByRole('button', { name: 'Review Squirtle', exact: true })
		).toBeEnabled();
		await expect(second.locator('li[data-pick="Squirtle"]')).toHaveCount(0);
		expect(await second.pageErrors()).toEqual([]);
	} finally {
		reset.resolve();
		await guest.close();
	}
});

test('a superseded reconnect turn never plays sound or creates a browser notification', async ({
	page: host,
	browser,
	baseURL
}) => {
	const guest = await browser.newPage({ baseURL, reducedMotion: 'reduce' });
	const turnReply = Promise.withResolvers<void>();
	const turnRead = Promise.withResolvers<void>();
	const pausedReply = Promise.withResolvers<void>();
	const pausedRead = Promise.withResolvers<void>();
	try {
		for (const page of [host, guest]) {
			await page.addInitScript(() => {
				const Native = window.EventSource;
				class Stream extends Native {
					constructor(url: string | URL) {
						super(url);
						(window as unknown as { stream: EventSource }).stream = this;
						this.addEventListener('message', (event) => {
							const { table, row } = JSON.parse(event.data);
							if (table === 'series')
								document.documentElement.dataset.revision = String(row.revision);
						});
					}
				}
				Object.defineProperty(window, 'EventSource', { value: Stream });
				class Sound {
					currentTime = 0;
					volume = 0;
					async play() {
						const html = document.documentElement;
						html.dataset.sounds = String(Number(html.dataset.sounds ?? 0) + 1);
					}
					pause() {}
				}
				class Alert {
					static permission = 'granted';
					static async requestPermission() {
						return 'granted';
					}
					constructor() {
						const html = document.documentElement;
						html.dataset.notifications = String(Number(html.dataset.notifications ?? 0) + 1);
					}
					close() {}
				}
				Object.defineProperty(window, 'Audio', { value: Sound });
				Object.defineProperty(window, 'Notification', { value: Alert });
				Object.defineProperty(document, 'hasFocus', { value: () => false });
				sessionStorage.setItem('pokedrafter:turn-sound', 'on');
				sessionStorage.setItem('pokedrafter:turn-alerts', 'on');
			});
		}
		const [first, second] = await start(host, guest);
		await second.evaluate(() => {
			const stream = (window as unknown as { stream: EventSource }).stream;
			stream.onerror?.(new Event('error'));
			document.documentElement.dataset.sounds = '0';
			document.documentElement.dataset.notifications = '0';
		});
		await expect(second.getByText(/Live updates are unavailable/)).toBeVisible();
		let reads = 0;
		await second.route(
			(url) => url.pathname.endsWith('/__data.json'),
			async (route) => {
				const response = await route.fetch();
				if (++reads === 1) {
					turnRead.resolve();
					await turnReply.promise;
				} else {
					pausedRead.resolve();
					await pausedReply.promise;
				}
				await route.fulfill({ response });
			}
		);
		await pick(first, 'Bulbasaur');
		await turnRead.promise;
		const granted = Number(await second.locator('html').getAttribute('data-revision'));
		if (host === second) {
			// The host's own reconnect read is held; use the authoritative revision for control.
			await host
				.locator('form[aria-label="Host controls"] input[name="revision"]')
				.evaluate((input, revision) => {
					(input as HTMLInputElement).value = String(revision);
				}, granted);
		}
		await host.getByRole('button', { name: 'Pause draft', exact: true }).click();
		await expect
			.poll(async () => Number(await second.locator('html').getAttribute('data-revision')))
			.toBeGreaterThan(granted);
		turnReply.resolve();
		await pausedRead.promise;
		await expect(second.locator('html')).toHaveAttribute('data-sounds', '0');
		await expect(second.locator('html')).toHaveAttribute('data-notifications', '0');
		pausedReply.resolve();
		await expect(second.locator('.board-banner [role=status]')).toContainText(
			'picks when the host resumes'
		);
		await second.evaluate(() => {
			(window as unknown as { stream: EventSource }).stream.onopen?.(new Event('open'));
		});
		await expect(second.getByText(/Live updates are unavailable/)).not.toBeVisible();
		await host.getByRole('button', { name: 'Resume draft', exact: true }).click();
		await expect(second.locator('html')).toHaveAttribute('data-sounds', '1');
		await expect(second.locator('html')).toHaveAttribute('data-notifications', '1');
		expect(await second.pageErrors()).toEqual([]);
	} finally {
		turnReply.resolve();
		pausedReply.resolve();
		await guest.close();
	}
});
