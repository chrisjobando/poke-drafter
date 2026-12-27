import { expect, test, type Page } from '@playwright/test';

async function openPage(page: Page, url: string) {
	await page.goto(url);
	// The preview height is zero until hydration wires up enhanced forms.
	await expect(page.getByLabel('Preview size')).toHaveText(/× [1-9]/);
}

async function signIn(page: Page, trainer: string) {
	await openPage(page, '/auth/signin');
	await page.getByLabel('Email address').fill(`${trainer}@example.invalid`);
	await page.getByLabel('Password', { exact: true }).fill(crypto.randomUUID());
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page.getByRole('heading', { name: 'My series' })).toBeVisible();
}

async function createSeries(page: Page, name: string) {
	const field = page.getByLabel('Series name');
	if (!(await field.isVisible()))
		await page.getByRole('button', { name: 'Host a series', exact: true }).click();
	await field.fill(name);
	await page.getByRole('button', { name: 'Create series' }).click();
}

async function confirmSignup(page: Page) {
	await expect(page.getByRole('heading', { name: 'Create account' })).toBeVisible();
	const password = crypto.randomUUID();
	await page.getByLabel('Email address').fill(`${crypto.randomUUID()}@example.invalid`);
	await page.getByLabel('Password', { exact: true }).fill(password);
	await page.getByLabel('Confirm password').fill(password);
	await page.getByRole('button', { name: 'Create account', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
	await expect(page.getByText(/check your email to confirm/i)).toBeVisible();
	const link = new URL(await (await page.request.get('/_test/mail')).text());
	expect(link.origin).toBe(new URL(page.url()).origin);
	await openPage(page, link.href);
	await expect(page.getByRole('heading', { name: 'Create your trainer' })).toBeVisible();
}

test('the public homepage explains the app and links to account entry points', async ({ page }) => {
	const response = await page.request.get('/');
	expect(response.status()).toBe(200);
	expect(await response.text()).toContain('Draft Pokemon with your friends.');
	await openPage(page, '/');
	await expect(page.locator('[data-preview-controls]')).toHaveCount(0);
	expect((await page.request.get('/_preview/state')).status()).toBe(404);
	await expect(page).toHaveURL(/\/$/);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(
		'Draft Pokemon with your friends.'
	);
	await page.getByRole('link', { name: 'Create an account', exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Create account', exact: true })).toBeVisible();
	await openPage(page, '/');
	await page
		.getByRole('navigation', { name: 'Get started' })
		.getByRole('link', { name: 'Sign in', exact: true })
		.click();
	await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});

test('signed-in trainers return from the homepage to My series', async ({ page }) => {
	await signIn(page, 'ada');
	await openPage(page, '/');
	await expect(page).toHaveURL(/\/series$/);
	await expect(page.getByRole('heading', { name: 'My series' })).toBeVisible();
});

test('the guest landing page keeps entry points readable across sizes and themes', async ({
	page
}) => {
	await openPage(page, '/');
	for (const theme of ['light', 'dark']) {
		await page.evaluate((theme) => {
			document.documentElement.dataset.theme = theme;
		}, theme);
		for (const width of [390, 768, 1280]) {
			const mode = width === 390 ? 'Mobile' : width === 768 ? 'Tablet' : 'Desktop';
			await page.getByRole('button', { name: mode, exact: true }).click();
			await expect(page.getByLabel('Preview size')).toHaveText(new RegExp(`^${width} × [1-9]`));
			const entry = page.getByRole('navigation', { name: 'Get started' });
			await expect(entry.getByRole('link', { name: 'Create an account' })).toBeVisible();
			await expect(entry.getByRole('link', { name: 'Sign in', exact: true })).toBeVisible();
			await expect(page.getByRole('region', { name: 'Have an invitation?' })).toBeVisible();
			await expect(page.locator('main ol li')).toHaveCount(3);
			await expect
				.poll(() =>
					page.locator('.scrollport').evaluate((node) => node.scrollWidth <= node.clientWidth)
				)
				.toBe(true);
			const heading = await page.getByRole('heading', { level: 1 }).boundingBox();
			const artwork = await page.locator('main .summit').boundingBox();
			expect(heading).not.toBeNull();
			expect(artwork).not.toBeNull();
			if (!heading || !artwork) throw new Error('Landing hero is not rendered.');
			if (width === 1280) expect(artwork.x).toBeGreaterThan(heading.x + heading.width);
			else expect(artwork.y).toBeGreaterThan(heading.y + heading.height);
		}
	}
	expect(await page.pageErrors()).toEqual([]);
});

test('series forms and shortlist use shared keyboard-accessible expansion', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await signIn(page, 'ada');
	await createSeries(page, 'Initial series');
	await expect(page.getByRole('heading', { name: 'Initial series', exact: true })).toBeVisible();
	await openPage(page, '/series');

	async function expand(name: string) {
		const trigger = page.getByRole('button', { name, exact: true });
		const panel = page.getByRole('region', { name, exact: true, includeHidden: true });
		const fold = page.locator('.ob-fold').filter({ has: panel });
		if ((await trigger.getAttribute('aria-expanded')) === 'true') {
			await trigger.press('Enter');
		}
		await expect(fold).toHaveCSS('grid-template-rows', '0px');
		await fold.evaluate((node) => {
			node.removeAttribute('data-expansion-observed');
			node.addEventListener('transitionrun', function observe(event) {
				if (
					event instanceof TransitionEvent &&
					event.target === node &&
					event.propertyName === 'grid-template-rows'
				) {
					node.setAttribute('data-expansion-observed', 'true');
					node.removeEventListener('transitionrun', observe);
				}
			});
		});
		await trigger.press('Enter');
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(panel).toBeVisible();
		await expect(fold).toHaveAttribute('data-expansion-observed', 'true');
		await expect(trigger).toBeFocused();
		return { trigger, panel, fold };
	}

	const host = await expand('Host a series');
	await host.panel.getByLabel('Series name').fill('Kept between expansions');
	await host.trigger.press('Space');
	await expect(host.panel).not.toBeVisible();
	await host.trigger.press('Enter');
	await expect(host.panel.getByLabel('Series name')).toHaveValue('Kept between expansions');

	const join = await expand('Join a series');
	const invite = join.panel.getByRole('textbox').first();
	await invite.fill('x'.repeat(64));
	const validationReady = Promise.withResolvers<void>();
	const showValidation = Promise.withResolvers<void>();
	await page.route(
		(url) => url.pathname === '/series' && url.search === '?/invite',
		async (route) => {
			const response = await route.fetch();
			validationReady.resolve();
			await showValidation.promise;
			await route.fulfill({ response });
		},
		{ times: 1 }
	);
	try {
		await join.panel.getByRole('button', { name: 'Review invitation', exact: true }).click();
		await validationReady.promise;
		await join.trigger.press('Space');
		await expect(join.panel).not.toBeVisible();
		showValidation.resolve();
		await expect(join.trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(
			join.panel.getByText('Paste the full invite link or the 64-character code from your host.')
		).toBeVisible();
	} finally {
		showValidation.resolve();
	}

	await createSeries(page, 'Shared disclosures');
	await expect(page.getByRole('heading', { name: 'Shared disclosures' })).toBeVisible();
	const shortlist = await expand('My shortlist');
	const shortlistContent = await shortlist.panel.textContent();
	expect(shortlistContent).toMatch(/\S/);
	await shortlist.trigger.press('Space');
	await expect(shortlist.panel).not.toBeVisible();
	expect(await shortlist.panel.textContent()).toBe(shortlistContent);
	expect(await page.pageErrors()).toEqual([]);
});

test('gym validation reopens Leader details and keeps its datalist lazy', async ({
	page: host,
	browser,
	baseURL
}) => {
	const guest = await browser.newPage({ baseURL });
	try {
		await Promise.all([signIn(host, 'ada'), signIn(guest, 'ben')]);
		await createSeries(host, 'Leader validation');
		await openPage(guest, await host.getByLabel('Group invite link').inputValue());
		await guest.getByRole('button', { name: 'Join series', exact: true }).click();
		await expect(host.getByRole('heading', { name: 'Trainers (2)' })).toBeVisible();
		await host.getByLabel('Gym name', { exact: true }).fill('Validation gym');
		const trigger = host.getByRole('button', { name: /^Leader details/ });
		const opponents = host.locator('#gym-opponents');
		const cap = host.getByRole('spinbutton', { name: 'Level cap', exact: true });
		const start = host.getByRole('button', { name: 'Start gym', exact: true });
		await expect(opponents).toHaveCount(0);
		await trigger.press('Enter');
		await expect(opponents).toHaveCount(1);
		await cap.fill('101');
		await trigger.press('Enter');
		await expect(opponents).toHaveCount(0);
		await start.click();
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(cap).toBeFocused();
		await expect(opponents).toHaveCount(1);
		await cap.fill('50');

		const leader = host.getByRole('textbox', { name: 'Gym leader', exact: true });
		await leader.evaluate((node) => node.removeAttribute('maxlength'));
		await leader.fill('x'.repeat(65));
		await trigger.press('Enter');
		await expect(opponents).toHaveCount(0);
		const validation = host.waitForResponse(
			(response) =>
				new URL(response.url()).search === '?/start' && response.request().method() === 'POST'
		);
		await start.click();
		expect((await validation).status()).toBe(400);
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(leader).toHaveAttribute('aria-invalid', 'true');
		await expect(leader).toBeFocused();
		await expect(leader).toHaveValue('x'.repeat(65));
		await expect(opponents).toHaveCount(1);
		expect(await host.pageErrors()).toEqual([]);
	} finally {
		await guest.close();
	}
});

test('turn alert settings float without moving My series or individual series content', async ({
	page
}) => {
	await mockAlerts(page);
	await signIn(page, 'ada');
	await createSeries(page, 'Floating alerts');
	await expect(page.getByRole('heading', { name: 'Floating alerts', exact: true })).toBeVisible();
	const seriesURL = page.url();
	let savedSound: boolean | undefined;

	for (const mode of ['Desktop', 'Mobile']) {
		for (const route of ['/series', seriesURL]) {
			await openPage(page, route);
			await page.getByRole('button', { name: mode, exact: true }).click();
			await expect(page.getByLabel('Preview size')).toHaveText(
				new RegExp(`^${mode === 'Mobile' ? 390 : 1280} × [1-9]`)
			);
			await page.emulateMedia({ reducedMotion: 'no-preference' });
			const trigger = page.getByRole('button', { name: 'Turn alerts', exact: true });
			const anchor =
				route === '/series'
					? page.getByRole('link', { name: /Floating alerts/ }).first()
					: page.getByRole('button', { name: 'My shortlist', exact: true });
			await trigger.scrollIntoViewIfNeeded();
			const before = await anchor.boundingBox();
			expect(before).not.toBeNull();
			const viewport = page.locator('[data-preview-frame] > .scrollport');
			const scrollHeight = await viewport.evaluate((node) => node.scrollHeight);
			const panelId = await trigger.getAttribute('aria-controls');
			if (!panelId) throw new Error('Turn alerts must identify its controlled surface');
			const surface = page.locator(`[id="${panelId}"]`);
			const chevron = trigger.locator('.ob-chevron');
			await page.mouse.move(0, 0);
			await expect(chevron).toHaveCSS('rotate', '45deg');
			await chevron.evaluate((node) => {
				node.addEventListener('transitionrun', function observe(event) {
					if (
						event instanceof TransitionEvent &&
						event.target === node &&
						event.propertyName === 'rotate'
					) {
						node.setAttribute('data-chevron-motion', 'rotate');
						node.removeEventListener('transitionrun', observe);
					}
				});
			});
			await page.evaluate((id) => {
				document.addEventListener('transitionrun', function observe(event) {
					if (
						event instanceof TransitionEvent &&
						event.target instanceof HTMLElement &&
						event.target.id === id &&
						['opacity', 'transform', 'translate', 'scale'].includes(event.propertyName)
					) {
						event.target.setAttribute('data-opening-motion', event.propertyName);
						document.removeEventListener('transitionrun', observe);
					}
				});
			}, panelId);
			await trigger.press('Enter');
			await expect(trigger).toHaveAttribute('aria-expanded', 'true');
			await expect(chevron).toHaveAttribute('data-chevron-motion', 'rotate');
			await expect(chevron).toHaveCSS('rotate', '225deg');
			await expect(surface).toBeVisible();
			await expect(surface).toHaveAccessibleName('Turn alerts');
			await expect(surface).toHaveAttribute(
				'data-opening-motion',
				/opacity|transform|translate|scale/
			);
			const sound = page.getByRole('switch', { name: 'Turn sound', exact: true });
			const alerts = page.getByRole('switch', { name: 'Browser alerts', exact: true });
			await expect(sound).toBeEnabled();
			await expect(alerts).toBeEnabled();
			await expect(sound).toBeInViewport({ ratio: 1 });
			await expect(alerts).toBeInViewport({ ratio: 1 });
			if (savedSound !== undefined) await expect(sound).toBeChecked({ checked: savedSound });
			const previousAlerts = await alerts.isChecked();
			savedSound = !(await sound.isChecked());
			await sound.setChecked(savedSound);
			await expect(alerts).toBeChecked({ checked: previousAlerts });
			await expect(trigger).toHaveAttribute('aria-expanded', 'true');
			await expect(surface).toBeVisible();
			await expect
				.poll(async () => {
					const panel = await surface.boundingBox();
					const frame = await page.locator('[data-preview-frame]').boundingBox();
					return (
						!!panel &&
						!!frame &&
						panel.x >= frame.x - 1 &&
						panel.y >= frame.y - 1 &&
						panel.x + panel.width <= frame.x + frame.width + 1 &&
						panel.y + panel.height <= frame.y + frame.height + 1
					);
				})
				.toBe(true);
			expect(await anchor.boundingBox()).toEqual(before);
			expect(await viewport.evaluate((node) => node.scrollHeight)).toBe(scrollHeight);
			await alerts.check();
			await expect(trigger).toHaveAttribute('aria-expanded', 'true');
			await expect(surface).toBeVisible();
			await alerts.press('Escape');
			await expect(alerts).not.toBeVisible();
			await expect(trigger).toBeFocused();
			await expect(chevron).toHaveCSS('rotate', '45deg');
			await trigger.press('Space');
			await expect(alerts).toBeChecked();
			await expect(sound).toBeChecked({ checked: savedSound });
			await alerts.uncheck();
			await page.getByRole('banner').click({ position: { x: 8, y: 8 } });
			await expect(alerts).not.toBeVisible();
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await trigger.press('Enter');
			await expect(alerts).toBeVisible();
			await expect(surface).toHaveCSS('transition-duration', /^0s(?:,\s*0s)*$/);
			await alerts.press('Escape');
			await expect(alerts).not.toBeVisible();
		}
	}
	expect(await page.pageErrors()).toEqual([]);
});

test('viewport switching keeps the app mounted and supports keyboard, persistence and narrow screens', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'light' });
	await openPage(page, '/auth/signin');
	const modes = page.getByRole('group', { name: 'View mode', exact: true });
	await expect(modes.getByRole('button')).toHaveCount(3);
	const mobile = modes.getByRole('button', { name: 'Mobile', exact: true });
	const tablet = modes.getByRole('button', { name: 'Tablet', exact: true });
	const desktop = modes.getByRole('button', { name: 'Desktop', exact: true });
	await expect(modes.getByRole('button').locator('svg')).toHaveCount(3);
	for (const metrics of await modes
		.getByRole('button')
		.locator('svg')
		.evaluateAll((icons) =>
			icons.map((icon) => {
				const bounds = icon.getBoundingClientRect();
				return [bounds.width, bounds.height, getComputedStyle(icon).strokeWidth];
			})
		))
		expect(metrics).toEqual([16, 16, '2px']);
	const marker = modes.locator('.ob-segment-ink[aria-hidden="true"]');
	await expect(marker).toHaveCSS('pointer-events', 'none');
	await expect(marker.locator('button, a, input')).toHaveCount(0);
	const normalInk = await modes
		.getByRole('button')
		.evaluateAll((buttons) => buttons.map((button) => getComputedStyle(button).color));
	const email = page.getByLabel('Email address');
	await email.fill('viewport@example.invalid');
	const main = await page.getByRole('main').elementHandle();
	if (!main) throw new Error('The preview app is not mounted');

	async function selected(name: string, width: number) {
		await expect(modes.getByRole('button', { name, exact: true })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		await expect(modes.getByRole('button', { pressed: true })).toHaveCount(1);
		await expect(page.getByLabel('Preview size')).toHaveText(new RegExp(`^${width} × [1-9]`));
		await expect
			.poll(() => page.locator('[data-preview-frame]').evaluate((node) => node.clientWidth))
			.toBe(width);
	}

	await expect(desktop).toHaveAttribute('aria-pressed', 'true');
	const target = await tablet.boundingBox();
	expect(target).not.toBeNull();
	await tablet.hover();
	await expect
		.poll(() =>
			marker.evaluate((node) => getComputedStyle(node).getPropertyValue('--ob-lean').trim())
		)
		.toBe('-3px');
	expect(await tablet.boundingBox()).toEqual(target);
	await expect(desktop).toHaveAttribute('aria-pressed', 'true');
	await page.mouse.move(0, 0);
	await expect
		.poll(() =>
			marker.evaluate((node) => getComputedStyle(node).getPropertyValue('--ob-lean').trim())
		)
		.toBe('0px');
	const originalClip = await marker.evaluate((node) => getComputedStyle(node).clipPath);
	await marker.evaluate((node) => {
		node.addEventListener('transitionrun', function observe(event) {
			if (
				event instanceof TransitionEvent &&
				event.target === node &&
				['--ob-segment-start', '--ob-segment-end'].includes(event.propertyName)
			) {
				node.setAttribute(
					'data-marker-motion',
					`${node.getAttribute('data-marker-motion') ?? ''} ${event.propertyName}`
				);
				const observed = node.getAttribute('data-marker-motion') ?? '';
				if (observed.includes('start') && observed.includes('end')) {
					node.removeEventListener('transitionrun', observe);
					for (const animation of node.getAnimations()) {
						if (
							animation instanceof CSSTransition &&
							['--ob-segment-start', '--ob-segment-end'].includes(animation.transitionProperty)
						) {
							animation.pause();
							animation.currentTime = 78;
						}
					}
				}
			}
		});
	});
	await mobile.click();
	await selected('Mobile', 390);
	await expect(marker).toHaveAttribute('data-marker-motion', /start/);
	await expect(marker).toHaveAttribute('data-marker-motion', /end/);
	expect(
		await marker.evaluate((node) =>
			getComputedStyle(node)
				.transitionDuration.split(',')
				.map(
					(duration) => Number.parseFloat(duration) * (duration.trim().endsWith('ms') ? 1 : 1000)
				)
		)
	).toEqual(expect.arrayContaining([220, 280]));
	const middleClip = await marker.evaluate((node) => getComputedStyle(node).clipPath);
	expect(middleClip).toMatch(/^inset\(/);
	expect(middleClip).not.toBe(originalClip);
	expect(
		await modes
			.getByRole('button')
			.evaluateAll((buttons) => buttons.map((button) => getComputedStyle(button).color))
	).toEqual(normalInk);
	expect(
		await modes.evaluate((node) => {
			const real = Array.from(node.querySelectorAll('button .ob-preview-label'));
			const copies = Array.from(node.querySelectorAll('.ob-segment-ink .ob-preview-label'));
			return (
				real.length === 3 &&
				copies.length === 3 &&
				real.every((label, index) => {
					const first = label.getBoundingClientRect();
					const second = copies[index].getBoundingClientRect();
					return (
						Math.abs(first.x - second.x) < 0.1 &&
						Math.abs(first.y - second.y) < 0.1 &&
						Math.abs(first.width - second.width) < 0.1 &&
						Math.abs(first.height - second.height) < 0.1
					);
				})
			);
		})
	).toBe(true);
	for (const metrics of await modes
		.locator('button, .ob-preview-label, .ob-segment-ink')
		.evaluateAll((nodes) =>
			nodes.map((node) => {
				const style = getComputedStyle(node);
				return [style.fontWeight, style.fontSize, style.lineHeight];
			})
		))
		expect(metrics).toEqual(['650', '14px', '20px']);
	const finalClip = await marker.evaluate((node) => {
		for (const animation of node.getAnimations()) animation.finish();
		return getComputedStyle(node).clipPath;
	});
	expect(finalClip).not.toBe(middleClip);
	await mobile.press('ArrowLeft');
	await expect(desktop).toBeFocused();
	await selected('Desktop', 1280);
	await desktop.press('ArrowUp');
	await expect(tablet).toBeFocused();
	await selected('Tablet', 768);
	await tablet.press('ArrowRight');
	await desktop.press('ArrowDown');
	await expect(mobile).toBeFocused();
	await selected('Mobile', 390);
	await mobile.press('Control+ArrowRight');
	await selected('Mobile', 390);
	await mobile.press('ArrowDown');
	await selected('Tablet', 768);
	await expect(email).toHaveValue('viewport@example.invalid');
	expect(await main.evaluate((node) => node.isConnected)).toBe(true);
	await main.dispose();

	await page.reload();
	await selected('Tablet', 768);
	const labels = modes.getByRole('button').locator('.ob-preview-label');
	await expect(labels).toHaveCount(3);
	for (const width of [383, 384, 390, 639, 640]) {
		await page.setViewportSize({ width, height: 844 });
		expect((await modes.boundingBox())?.width).toBe(width >= 384 ? 298 : 154);
		expect(await modes.locator('..').ariaSnapshot()).toContain('Local preview');
		await expect(page.getByRole('status', { name: 'Preview size' })).toHaveCount(1);
		for (const label of await labels.all()) {
			if (width >= 384) await expect(label).toBeVisible();
			else await expect(label).not.toBeVisible();
		}
		for (const side of [
			page.getByText('Local preview', { exact: true }),
			page.getByLabel('Preview size')
		]) {
			await expect
				.poll(async () => {
					const bounds = await side.boundingBox();
					return !!bounds && bounds.width > 1 && bounds.height > 1;
				})
				.toBe(width >= 640);
		}
		expect(
			await modes.evaluate((node) => {
				const bounds = node.getBoundingClientRect();
				const bar = node.parentElement;
				return (
					!!bar &&
					bar.getBoundingClientRect().height === 52 &&
					bounds.left >= 0 &&
					bounds.right <= innerWidth
				);
			})
		).toBe(true);
	}
	await page.setViewportSize({ width: 375, height: 720 });
	await expect(mobile).toHaveAccessibleName('Mobile');
	await expect(tablet).toHaveAccessibleName('Tablet');
	await expect(desktop).toHaveAccessibleName('Desktop');
	expect(
		await modes.evaluate((node) => {
			const bounds = node.getBoundingClientRect();
			return bounds.left >= 0 && bounds.right <= innerWidth;
		})
	).toBe(true);
	await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
	await expect(marker).toBeHidden();
	await tablet.press('ArrowRight');
	await expect(desktop).toBeFocused();
	await expect(desktop).toHaveAttribute('aria-pressed', 'true');
	expect(await page.pageErrors()).toEqual([]);
});

test('Momentum keeps button targets stationary and preserves themes on narrow screens', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'light' });
	await openPage(page, '/auth/signin');
	const shell = page.locator('.ob-refined.ob-honeycomb');
	await expect(shell).toHaveClass(/ob-honeycomb/);
	await expect(shell).not.toHaveCSS('background-image', 'none');
	await expect(page.locator('.ob-dots')).toHaveCount(0);
	const submit = page.getByRole('button', { name: 'Sign in', exact: true });
	const before = await submit.boundingBox();
	if (!before) throw new Error('Sign-in button is not visible');
	await submit.hover({ position: { x: before.width - 4, y: before.height / 2 } });
	await expect
		.poll(() => submit.evaluate((node) => node.style.getPropertyValue('--ob-pull-x')))
		.not.toBe('');
	expect(await submit.boundingBox()).toEqual(before);
	const darkTheme = page.getByRole('radio', { name: 'Dark', exact: true }).locator('..');
	const themeTarget = await darkTheme.boundingBox();
	const highlight = page
		.getByRole('group', { name: 'Color theme', exact: true })
		.locator('.ob-segment-ink');
	const highlightX = () =>
		highlight.evaluate((node) =>
			Number.parseFloat(getComputedStyle(node).getPropertyValue('--ob-lean'))
		);
	const restingX = await highlightX();
	await darkTheme.hover();
	await expect.poll(highlightX).toBeGreaterThan(restingX + 1);
	expect(await darkTheme.boundingBox()).toEqual(themeTarget);
	await expect(page.getByRole('radio', { name: 'System', exact: true })).toBeChecked();
	await page.mouse.move(0, 0);
	await expect.poll(highlightX).toBeCloseTo(restingX, 1);
	await submit.hover({ position: { x: before.width - 4, y: before.height / 2 } });
	await expect
		.poll(() => submit.evaluate((node) => node.style.getPropertyValue('--ob-pull-x')))
		.not.toBe('');
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await expect
		.poll(() => shell.evaluate((node) => node.style.getPropertyValue('--ob-grid-offset')))
		.toBe('');
	await expect
		.poll(() => submit.evaluate((node) => node.style.getPropertyValue('--ob-pull-x')))
		.toBe('');
	await darkTheme.hover();
	await expect.poll(highlightX).toBeCloseTo(restingX, 1);

	await page.getByRole('button', { name: 'Mobile', exact: true }).click();
	await page.getByRole('radio', { name: 'Dark', exact: true }).check();
	await expect(shell).toHaveCSS('color-scheme', 'dark');
	await expect(shell).toHaveCSS('background-color', 'rgb(21, 21, 23)');
	await page.reload();
	await expect(page.getByRole('radio', { name: 'Dark', exact: true })).toBeChecked();
	await page.getByRole('radio', { name: 'Light', exact: true }).focus();
	await page.keyboard.press('Space');
	await expect(shell).toHaveCSS('color-scheme', 'light');
	await expect(shell).toHaveCSS('background-color', 'rgb(250, 247, 243)');
	await page.getByRole('radio', { name: 'System', exact: true }).check();
	await page.emulateMedia({ colorScheme: 'dark' });
	await expect(shell).toHaveCSS('background-color', 'rgb(21, 21, 23)');
});

test('the privacy policy is public and remains accessible after sign-in', async ({ page }) => {
	await openPage(page, '/');
	await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy policy' }).click();
	await expect(page).toHaveURL(/\/privacy$/);
	await expect(page.getByRole('heading', { name: 'Privacy policy', exact: true })).toBeVisible();
	const publicResponse = await page.request.get('/privacy');
	expect(publicResponse.status()).toBe(200);
	expect(await publicResponse.text()).toContain('<h1');
	await expect(
		page.getByRole('main').getByRole('link', { name: 'obando-app-support@googlegroups.com' })
	).toHaveAttribute('href', 'mailto:obando-app-support@googlegroups.com');
	await expect(page.locator('article p').last()).toHaveText(
		'Privacy and account-data questions can be sent to obando-app-support@googlegroups.com. Do not send passwords, recovery codes or authentication tokens. Contacting support does not automatically delete your account or shared content.'
	);
	await expect(page.locator('section[aria-labelledby="retention"]')).toContainText(
		'The app does not currently provide self-service account deletion or an in-app privacy-request form.'
	);

	await signIn(page, 'ada');
	await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy policy' }).click();
	await expect(page).toHaveURL(/\/privacy$/);
	await expect(page.getByRole('heading', { name: 'Privacy policy', exact: true })).toBeVisible();
	await expect(
		page.getByRole('button', { name: 'Profile menu for Ada', exact: true })
	).toBeVisible();
});

test('terms are public, preserve the approved wording and remain accessible after sign-in', async ({
	page
}) => {
	await openPage(page, '/');
	await page.getByRole('contentinfo').getByRole('link', { name: 'Terms of use' }).click();
	await expect(page).toHaveURL(/\/terms$/);
	await expect(page.getByRole('heading', { name: 'Terms of use', exact: true })).toBeVisible();
	const response = await page.request.get('/terms');
	expect(response.status()).toBe(200);
	expect(await response.text()).toContain('Terms of use');
	await expect(page.locator('article header p').first()).toHaveText(
		'Last updated: December 20, 2026'
	);
	await expect(page.locator('article header p').last()).toHaveText(
		'PokeDrafter lets friends run private Pokemon drafts, build teams and track gym results.'
	);
	await expect(page.locator('article > p')).toHaveText([
		"Use the app only with accounts you own or are authorized to use. Do not attempt to access another person's private data, bypass access controls or disrupt the service.",
		'You are responsible for the content you submit and for sharing it only with people you intend to have access.',
		'Google and Discord sign-in are optional ways to authenticate. Each provider operates under its own terms. See the Privacy policy for information about data handled by this app.',
		'For support or privacy questions, email obando-app-support@googlegroups.com. Do not send passwords, recovery codes or authentication tokens.'
	]);
	await expect(
		page.getByRole('main').getByRole('link', { name: 'obando-app-support@googlegroups.com' })
	).toHaveAttribute('href', 'mailto:obando-app-support@googlegroups.com');
	await page.getByRole('main').getByRole('link', { name: 'Privacy policy' }).click();
	await expect(page).toHaveURL(/\/privacy$/);

	await signIn(page, 'ada');
	await page.getByRole('contentinfo').getByRole('link', { name: 'Terms of use' }).click();
	await expect(page).toHaveURL(/\/terms$/);
	await expect(
		page.getByRole('button', { name: 'Profile menu for Ada', exact: true })
	).toBeVisible();
	await expect(
		page.getByRole('contentinfo').getByRole('link', { name: 'Terms of use' })
	).toHaveAttribute('aria-current', 'page');
});

test('confirmed trainers can keep the default portrait and skip setup on return', async ({
	page
}) => {
	await openPage(page, '/auth/signup');
	await confirmSignup(page);
	await page.getByLabel('Trainer name').fill('Rin');
	await page.getByRole('button', { name: 'Start your journey' }).click();
	await expect(page.getByRole('heading', { name: 'My series' })).toBeVisible();
	await openPage(page, '/auth/create-profile');
	await expect(page).toHaveURL(/\/series$/);
	await expect(
		page.getByRole('button', { name: 'Profile menu for Rin', exact: true })
	).toBeVisible();
});

test('invited trainers keep their chosen look through a retry and return to the invitation', async ({
	page,
	browser,
	baseURL
}) => {
	const host = await browser.newPage({ baseURL });
	try {
		await signIn(host, 'ada');
		await createSeries(host, 'New trainer circuit');
		const invite = await host.getByLabel('Group invite link').inputValue();
		expect(new URL(invite).origin).toBe(baseURL);
		await openPage(page, `/?invite=${new URL(invite).pathname.split('/').pop()}`);
		await page.getByRole('link', { name: 'Create an account' }).click();
		await confirmSignup(page);
		await page.getByRole('button', { name: 'Mobile', exact: true }).click();
		const portrait = page.getByRole('group', { name: 'Trainer portrait' });
		const preview = portrait.locator('svg[viewBox="0 0 32 32"]');
		const original = await preview.innerHTML();
		await portrait.getByRole('button', { name: 'Randomize' }).click();
		await expect(preview).not.toHaveJSProperty('innerHTML', original);
		await portrait.getByText('Customize portrait').click();
		await portrait.getByText('Braids', { exact: true }).click();
		await portrait.locator('label[title="Indigo"]').click();
		await portrait.locator('label[title="Teal"]').click();
		const name = page.getByLabel('Trainer name');
		const start = page.getByRole('button', { name: 'Start your journey' });
		await name.fill('   ');
		await start.click();
		await expect(page.getByText('Name is required')).toBeVisible();
		await expect(portrait.getByRole('radio', { name: 'Teal' })).toBeChecked();
		await portrait.getByText('Customize portrait').click();
		await name.fill('Kai');
		await start.click();
		await expect(page).toHaveURL(invite);
		await expect(page.getByRole('button', { name: 'Join series' })).toBeVisible();
		const speculative: string[] = [];
		page.on('request', (request) => {
			if (new URL(request.url()).pathname === '/series/__data.json')
				speculative.push(request.method());
		});
		await page.getByRole('link', { name: 'Not now' }).hover();
		await expect(host.getByRole('heading', { name: 'Trainers (1)' })).toBeVisible();
		await openPage(page, '/account');
		await expect(page.getByLabel('Trainer name')).toHaveValue('Kai');
		await page.getByText('Customize portrait').click();
		expect(speculative).toEqual([]);
		for (const option of ['Braids', 'Indigo', 'Teal']) {
			await expect(page.getByRole('radio', { name: option, exact: true })).toBeChecked();
		}
	} finally {
		await host.close();
	}
});

test('the profile menu reflects saved changes and signs out from the mobile header', async ({
	page
}) => {
	await signIn(page, 'cam');
	const avatar = page.getByRole('button', { name: /^Profile menu for / });
	const menu = page.getByRole('navigation', { name: 'Trainer account' });
	await avatar.press('Enter');
	await expect(menu.getByText('cam@example.invalid')).toBeVisible();
	await expect(page.getByRole('banner').getByRole('group', { name: 'Color theme' })).toHaveCount(0);
	await page.keyboard.press('Tab');
	await expect(menu.getByRole('link', { name: 'My series' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(menu).toBeHidden();
	await expect(avatar).toBeFocused();
	await avatar.click();
	await menu.getByRole('link', { name: 'Profile & settings' }).click();
	await expect(menu).toBeHidden();
	await page.getByLabel('Trainer name').fill('  Sage  ');
	await page.getByText('Customize portrait').click();
	const face = page.getByRole('group', { name: 'Face style' }).getByRole('radio').nth(1);
	const hair = page.getByRole('group', { name: 'Hairstyle' }).getByRole('radio').nth(1);
	await face.check();
	await hair.check();
	const faceValue = await face.getAttribute('value');
	const hairValue = await hair.getAttribute('value');
	await page.locator('label[title="Violet"]').click();
	await page.getByText('Customize portrait').click();
	await page.getByRole('button', { name: 'Save profile' }).click();
	await expect(page.getByText('Trainer profile saved.')).toBeVisible();
	await expect(avatar).toHaveAccessibleName('Profile menu for Sage');
	await expect(avatar.locator('svg')).toHaveJSProperty(
		'innerHTML',
		await page.locator('form.ob-surface svg[viewBox="0 0 32 32"]').innerHTML()
	);
	await page.reload();
	await expect(page.getByLabel('Preview size')).toHaveText(/× [1-9]/);
	await expect(page.getByLabel('Trainer name')).toHaveValue('Sage');
	await page.getByText('Customize portrait').click();
	await expect(page.getByRole('radio', { name: 'Violet' })).toBeChecked();
	await expect(face).toBeChecked();
	await expect(hair).toBeChecked();
	await expect(face).toHaveAttribute('value', faceValue!);
	await expect(hair).toHaveAttribute('value', hairValue!);
	await page.getByRole('button', { name: 'Mobile', exact: true }).click();
	await page.getByRole('heading', { name: 'Appearance' }).waitFor();
	await page.getByRole('radio', { name: 'Dark', exact: true }).check();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await avatar.click();
	await page.getByRole('banner').click({ position: { x: 8, y: 8 } });
	await expect(menu).toBeHidden();
	await avatar.click();
	await menu.getByRole('button', { name: 'Sign out' }).click();
	await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
	await expect(avatar).toHaveCount(0);
	await expect(
		page.getByRole('banner').getByRole('radio', { name: 'Dark', exact: true })
	).toBeChecked();
});

test('password recovery handles an expired link and preserves the invitation', async ({
	page,
	request,
	baseURL
}) => {
	const invite = 'a'.repeat(64);
	await openPage(page, `/auth/signin?invite=${invite}`);
	await page.getByRole('link', { name: 'Forgot password?' }).click();
	await expect(page.getByRole('heading', { name: 'Reset password' })).toBeVisible();
	await page.getByLabel('Email address').fill('cam@example.invalid');
	await page.getByRole('button', { name: 'Send reset link' }).click();
	await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();

	const link = new URL(await (await request.get('/_test/mail')).text());
	expect(link.origin).toBe(baseURL);
	const expired = new URL(link);
	expired.searchParams.set('code', 'expired');
	await openPage(page, expired.href);
	await expect(page.getByText(/reset link expired/)).toBeVisible();
	await openPage(page, link.href);
	const password = crypto.randomUUID();
	await page.getByLabel('New password', { exact: true }).fill(password);
	const confirmation = page.getByLabel('Confirm new password');
	await confirmation.fill(`${password}x`);
	const update = page.getByRole('button', { name: 'Update password' });
	await update.click();
	await expect(page.getByText(/passwords did not match/)).toBeVisible();
	await confirmation.fill(password);
	await update.click();
	await expect(page.getByRole('heading', { name: 'Password changed' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Review invitation' })).toHaveAttribute(
		'href',
		`/join/${invite}`
	);
});

const unavailable = { 'x-test-pokemon': 'unavailable' };

test('Google signup preserves an invitation through trainer creation without joining early', async ({
	page,
	browser,
	baseURL
}) => {
	const host = await browser.newPage({ baseURL });
	try {
		await signIn(host, 'ada');
		await createSeries(host, 'Social trainer circuit');
		const invite = await host.getByLabel('Group invite link').inputValue();
		await openPage(page, invite);
		await page.getByRole('link', { name: 'Create an account' }).click();
		await page.getByRole('button', { name: 'Continue with Google' }).click();
		await expect(page.getByRole('heading', { name: 'Create your trainer' })).toBeVisible();
		await page.getByLabel('Trainer name').fill('Nova');
		await page.getByRole('button', { name: 'Start your journey' }).click();
		await expect(page).toHaveURL(invite);
		await expect(page.getByRole('button', { name: 'Join series' })).toBeVisible();
		await expect(host.getByRole('heading', { name: 'Trainers (1)' })).toBeVisible();
		await openPage(page, '/account');
		await expect(page.getByText('Google connected', { exact: true })).toBeVisible();
		await expect(page.getByRole('link', { name: 'Set a password' })).toBeVisible();
	} finally {
		await host.close();
	}
});

test('Discord sign-in returns an existing trainer to the same account', async ({ page }) => {
	await signIn(page, 'ada');
	const before = await (await page.request.get('/_test/claims')).json();
	await page.getByRole('button', { name: 'Profile menu for Ada', exact: true }).click();
	await page.getByRole('button', { name: 'Sign out' }).click();
	await page.getByRole('button', { name: 'Continue with Discord' }).click();
	await expect(page.getByRole('heading', { name: 'My series' })).toBeVisible();
	expect(await (await page.request.get('/_test/claims')).json()).toEqual(before);
	await expect(
		page.getByRole('button', { name: 'Profile menu for Ada', exact: true })
	).toBeVisible();
});

test('connecting a provider keeps the trainer and rejects a different signed-in account on return', async ({
	page,
	context,
	baseURL
}) => {
	await signIn(page, 'ben');
	const before = await (await page.request.get('/_test/claims')).json();
	await openPage(page, '/account');
	await page.getByRole('button', { name: 'Connect Google', exact: true }).click();
	await expect(page.getByText('Sign-in method connected.', { exact: true })).toBeVisible();
	await expect(page.getByText('Google connected', { exact: true })).toBeVisible();
	expect(await (await page.request.get('/_test/claims')).json()).toEqual(before);
	await expect(page.getByRole('button', { name: 'Connect Google', exact: true })).toHaveCount(0);

	const start = await page.request.post('/auth/oauth', {
		headers: { origin: baseURL! },
		form: { provider: 'discord', intent: 'link' },
		maxRedirects: 0
	});
	expect(start.status()).toBe(303);
	await context.addCookies([{ name: 'test-trainer', value: 'ada@example.invalid', url: baseURL! }]);
	await openPage(page, start.headers().location);
	await expect(page.getByText(/sign-in attempt expired/)).toBeVisible();
	const after = await (await page.request.get('/_test/claims')).json();
	expect(after.email).toBe('ada@example.invalid');
	expect(after.sub).not.toBe(before.sub);
	await expect(page.getByText('Sign-in method connected.', { exact: true })).toHaveCount(0);
});

test('cancelled and unavailable providers leave email sign-in and the invitation usable', async ({
	page,
	context,
	baseURL
}) => {
	const invite = 'c'.repeat(64);
	await openPage(page, `/auth/signin?invite=${invite}`);
	const start = await page.request.post(`/auth/oauth?invite=${invite}`, {
		headers: { origin: baseURL! },
		form: { provider: 'discord', intent: 'signin' },
		maxRedirects: 0
	});
	expect(start.status()).toBe(303);
	const cancelled = new URL(start.headers().location);
	cancelled.searchParams.delete('code');
	cancelled.searchParams.set('error', 'access_denied');
	cancelled.searchParams.set('error_description', '<untrusted provider text>');
	await openPage(page, cancelled.href);
	await expect(page.getByText(/sign-in was cancelled/i)).toBeVisible();
	await expect(page).toHaveURL(new RegExp(`/auth/signin\\?oauth=cancelled&invite=${invite}$`));
	await expect(page.getByText('<untrusted provider text>')).toHaveCount(0);
	await context.addCookies([{ name: 'test-oauth-unavailable', value: '1', url: baseURL! }]);
	await page.getByRole('button', { name: 'Continue with Google' }).click();
	await expect(page.getByText(/sign-in method is unavailable/i)).toBeVisible();
	await page.getByLabel('Email address').fill('ada@example.invalid');
	await page.getByLabel('Password', { exact: true }).fill(crypto.randomUUID());
	await page.getByRole('button', { name: 'Sign in', exact: true }).click();
	await expect(page).toHaveURL(`/join/${invite}`);
});

test('OAuth rejects unsupported providers, cross-origin starts and callbacks without browser context', async ({
	page,
	baseURL
}) => {
	const invalid = await page.request.post('/auth/oauth', {
		headers: { origin: baseURL! },
		form: { provider: 'github', intent: 'signin' }
	});
	expect(invalid.status()).toBe(400);
	const crossOrigin = await page.request.post('/auth/oauth', {
		headers: { origin: 'https://other.example.invalid' },
		form: { provider: 'google', intent: 'signin' }
	});
	expect(crossOrigin.status()).toBe(403);
	await openPage(page, '/auth/oauth?code=unrequested&next=https://other.example.invalid');
	await expect(page).toHaveURL(/\/auth\/signin\?oauth=expired$/);
	await expect(page.getByText(/sign-in attempt expired/)).toBeVisible();

	const start = await page.request.post('/auth/oauth', {
		headers: { origin: baseURL! },
		form: { provider: 'google', intent: 'signin' },
		maxRedirects: 0
	});
	expect(start.status()).toBe(303);
	await openPage(page, '/auth/oauth?code=invalid');
	await expect(page).toHaveURL(/\/auth\/signin\?oauth=expired$/);
	expect(await (await page.request.get('/_test/claims')).json()).toBeNull();
	await openPage(page, start.headers().location);
	await expect(page).toHaveURL(/\/auth\/signin\?oauth=expired$/);
});

test('mobile preparation retries basic details without allowing a pick', async ({ page }) => {
	await signIn(page, 'ada');
	await createSeries(page, 'Practice');
	await expect(page.getByRole('heading', { name: 'Prepare your picks' })).toBeVisible();
	await page.getByRole('button', { name: 'Mobile', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Review selection' })).toBeVisible();
	await page.setExtraHTTPHeaders(unavailable);
	await page.getByLabel('Search by name or #').fill('Charmander');
	await page.getByRole('button', { name: 'Preview', exact: true }).click();
	const details = page.getByRole('dialog', { name: 'Pokémon details' });
	const notice = details.getByText('Basic preview. Live details are unavailable.');
	await expect(notice).toBeVisible();
	await expect(details.getByText(/Base stats/)).toBeVisible();
	await expect(details.getByRole('button', { name: 'Draft Charmander' })).toHaveCount(0);
	await page.setExtraHTTPHeaders({});
	await details.getByRole('button', { name: 'Retry details' }).click();
	await expect(notice).toHaveCount(0);
	await expect(details.getByRole('heading', { name: 'Charmander' })).toBeVisible();
	await details.getByRole('button', { name: 'Favorite Charmander' }).click();
	await details.getByRole('button', { name: 'Close' }).click();
	await page.getByText('My shortlist', { exact: true }).click();
	await page.getByLabel('Add a favorite').selectOption({ label: 'Charmander' });
	await page.getByRole('button', { name: 'Preview Charmander from shortlist' }).click();
	await expect(details.getByRole('heading', { name: 'Charmander' })).toBeVisible();
	await details.getByRole('button', { name: 'Close' }).click();
	await page.getByRole('button', { name: 'Remove Charmander from shortlist' }).press('Enter');
	await expect(page.getByLabel('Add a favorite')).toBeFocused();
});

test('device controls keep fixed targets and visible selection in forced colors', async ({
	page
}) => {
	await signIn(page, 'ada');
	await createSeries(page, 'Control feedback');
	await expect(page.getByRole('heading', { name: 'Control feedback', exact: true })).toBeVisible();
	const seriesURL = page.url();
	await openPage(page, '/privacy');
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	const shell = page.locator('.ob-honeycomb');
	const scrollport = page.locator('.scrollport');
	const start = await shell.evaluate(
		(node) =>
			node.getBoundingClientRect().top +
			parseFloat(node.style.getPropertyValue('--ob-grid-offset') || '0')
	);
	const initialScroll = await scrollport.evaluate((node) => node.scrollTop);
	await scrollport.evaluate((node) => (node.scrollTop = 120));
	await expect.poll(() => scrollport.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
	await expect
		.poll(async () => {
			const scroll = await scrollport.evaluate((node) => node.scrollTop);
			return shell.evaluate(
				(node, { start, distance }) =>
					Math.abs(
						node.getBoundingClientRect().top +
							parseFloat(node.style.getPropertyValue('--ob-grid-offset')) -
							start +
							distance * 0.25
					),
				{ start, distance: scroll - initialScroll }
			);
		})
		.toBeLessThan(0.1);
	await openPage(page, seriesURL);
	const preview = page.getByRole('button', { name: 'Preview', exact: true });
	await preview.scrollIntoViewIfNeeded();
	const before = await preview.boundingBox();
	await preview.hover();
	await expect(preview).toHaveCSS('transform', 'none');
	expect(await preview.boundingBox()).toEqual(before);
	await page.mouse.down();
	await expect(preview).toHaveCSS('transform', 'none');
	expect(await preview.boundingBox()).toEqual(before);
	await page.mouse.move(0, 0);
	await page.mouse.up();

	const modes = page.getByRole('group', { name: 'Pokédex modes' });
	for (const name of ['Recommended', 'Favorites', 'Browse']) {
		const button = modes.getByRole('button', { name, exact: true });
		await button.hover();
		await expect
			.poll(() => button.evaluate((node) => getComputedStyle(node, '::before').translate))
			.toBe('none');
		await page.mouse.down();
		await expect
			.poll(() => button.evaluate((node) => getComputedStyle(node, '::before').translate))
			.toBe('none');
		await page.mouse.move(0, 0);
		await page.mouse.up();
	}

	await page.emulateMedia({ forcedColors: 'active' });
	const selectionStyles = await modes.getByRole('button').evaluateAll((buttons) =>
		buttons.slice(0, 2).map((button) => {
			const style = getComputedStyle(button);
			return {
				border: style.border,
				outline: style.outline,
				decoration: style.textDecorationLine
			};
		})
	);
	expect(selectionStyles[0]).not.toEqual(selectionStyles[1]);
	await modes.getByRole('button', { name: 'Favorites', exact: true }).click();
	await expect(modes.getByRole('button', { name: 'Favorites', exact: true })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await modes.getByRole('button', { name: 'Browse', exact: true }).click();
	const browse = page.getByRole('dialog', { name: 'Browse Pokédex' });
	const available = browse.getByRole('button', { name: 'Available', exact: true });
	await available.click();
	await browse.getByRole('searchbox', { name: 'Name or number' }).focus();
	await expect(available).not.toHaveCSS('outline-style', 'none');
	await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'none' });
	await expect(preview).toHaveCSS('transform', 'none');
});

test('stat meters retain their nodes and update readings across species', async ({ page }) => {
	await signIn(page, 'ada');
	await createSeries(page, 'Stat readings');
	await page.getByRole('button', { name: 'Browse', exact: true }).click();
	const browse = page.getByRole('dialog', { name: 'Browse Pokédex' });
	const search = browse.getByRole('searchbox', { name: 'Name or number' });
	await search.fill('Charmander');
	await browse.getByRole('button', { name: 'Preview Charmander', exact: true }).click();
	const meters = browse.getByRole('meter');
	await expect(meters).toHaveCount(6);
	const hp = browse.getByRole('meter', { name: 'HP', exact: true });
	await expect(hp).toHaveAttribute('aria-valuenow', '39');
	const originalHp = await hp.elementHandle();
	if (!originalHp) throw new Error('HP meter is not mounted');
	for (const meter of await meters.all()) {
		await expect(meter).toHaveAttribute('aria-valuemin', '0');
		await expect(meter).toHaveAttribute('aria-valuemax', '255');
	}
	await search.fill('Squirtle');
	await browse.getByRole('button', { name: 'Preview Squirtle', exact: true }).click();
	await expect(hp).toHaveAttribute('aria-valuenow', '44');
	expect(
		await originalHp.evaluate(
			(node) => node.isConnected && node.getAttribute('aria-valuenow') === '44'
		)
	).toBe(true);
	await originalHp.dispose();
});

test('Browse reveals the cabinet with its PC opening instead of showing it underneath', async ({
	page
}) => {
	await signIn(page, 'ada');
	await createSeries(page, 'PC opening');
	await page.emulateMedia({ reducedMotion: 'no-preference' });

	for (const mode of ['Mobile', 'Desktop']) {
		await page.getByRole('button', { name: mode, exact: true }).click();
		const opening = await page.evaluateHandle(() => {
			const original = Element.prototype.animate;
			const animations: Animation[] = [];
			Element.prototype.animate = function (this: Element, keyframes, options) {
				const animation = original.call(this, keyframes, options);
				if (this.matches('.pc-glass, .pc-screen, .pc-keyboard, .pc-cabinet')) {
					animation.pause();
					animation.currentTime = 0;
					animations.push(animation);
				}
				return animation;
			};
			return {
				animations,
				restore() {
					Element.prototype.animate = original;
				}
			};
		});
		try {
			const open = page.getByRole('button', { name: 'Browse', exact: true });
			await open.click();
			const browse = page.getByRole('dialog', { name: 'Browse Pokédex' });
			const cabinet = page.locator('.pc-cabinet');
			const glass = page.locator('.pc-glass');
			const close = browse.getByRole('button', { name: 'Close', exact: true });
			await expect.poll(() => opening.evaluate((state) => state.animations.length)).toBe(4);
			await expect(cabinet).toHaveCSS('opacity', '0');
			const compact = await glass.evaluate((node) => getComputedStyle(node).transform);
			const closePosition = await close.boundingBox();
			expect(closePosition).not.toBeNull();
			await opening.evaluate((state) => {
				for (const animation of state.animations) animation.currentTime = 765.6;
			});
			await expect
				.poll(() => cabinet.evaluate((node) => Number(getComputedStyle(node).opacity)))
				.toBeCloseTo(0.5, 1);
			await expect(glass).not.toHaveCSS('transform', compact);
			expect(await close.boundingBox()).toEqual(closePosition);
			await opening.evaluate((state) => {
				for (const animation of state.animations) animation.currentTime = 870;
			});
			await expect(cabinet).toHaveCSS('opacity', '1');
			await expect(glass).toHaveCSS('opacity', '0');
			await opening.evaluate((state) => {
				for (const animation of state.animations) animation.finish();
				state.restore();
			});
			await close.click();
			await expect(browse).not.toBeVisible();
			await expect(open).toBeFocused();
		} finally {
			await opening.evaluate((state) => {
				for (const animation of state.animations) animation.finish();
				state.restore();
			});
			await opening.dispose();
		}
	}
});

test('Browse cancels pending inspection before its decorative outro finishes', async ({ page }) => {
	await signIn(page, 'ada');
	await createSeries(page, 'Inspection cancellation');
	await page.getByRole('button', { name: 'Mobile', exact: true }).click();
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	const open = page.getByRole('button', { name: 'Browse', exact: true });
	await open.click();
	const browse = page.getByRole('dialog', { name: 'Browse Pokédex' });
	const close = browse.getByRole('button', { name: 'Close', exact: true });
	expect(
		await close.evaluate((button) =>
			document.getAnimations().some((animation) => {
				const effect = animation.effect;
				return (
					animation.playState === 'running' &&
					effect instanceof KeyframeEffect &&
					effect.target instanceof Element &&
					effect.target.contains(button) &&
					effect.getKeyframes().some((frame) => frame.transform && frame.transform !== 'none')
				);
			})
		)
	).toBe(false);
	await browse.getByRole('searchbox', { name: 'Name or number' }).fill('Charmander');
	const ready = Promise.withResolvers<void>();
	const release = Promise.withResolvers<void>();
	const failures: string[] = [];
	page.on('requestfailed', (request) => {
		if (request.url().includes('?/previewPokemon')) {
			failures.push(request.failure()?.errorText ?? 'Unknown request failure');
		}
	});
	await page.route(
		/\?\/previewPokemon$/,
		async (route) => {
			const response = await route.fetch();
			ready.resolve();
			await release.promise;
			await route.fulfill({ response });
		},
		{ times: 1 }
	);
	try {
		await browse.getByRole('button', { name: 'Preview Charmander', exact: true }).click();
		await ready.promise;
		await close.evaluate((button) => {
			button.addEventListener(
				'click',
				() => {
					for (const animation of document.getAnimations()) animation.pause();
				},
				{ once: true }
			);
		});
		await close.click();
		await expect.poll(() => failures).toContain('net::ERR_ABORTED');
	} finally {
		release.resolve();
		await page.evaluate(() => {
			for (const animation of document.getAnimations()) animation.finish();
		});
	}
	await expect(browse).toBeHidden();
	await expect(page.getByRole('dialog', { name: 'Pokémon details' })).toBeHidden();
	await expect(open).toBeFocused();
	await open.click();
	await browse.getByRole('searchbox', { name: 'Name or number' }).fill('Squirtle');
	await browse.getByRole('button', { name: 'Preview Squirtle', exact: true }).click();
	await expect(
		page.getByRole('dialog', { name: 'Pokémon details' }).getByRole('heading', { name: 'Squirtle' })
	).toBeVisible();
});

test('compare across filters without fetching previews or losing the mobile grid', async ({
	page
}) => {
	await signIn(page, 'ada');
	await createSeries(page, 'Compare circuit');
	await expect(page.getByRole('heading', { name: 'Prepare your picks' })).toBeVisible();
	await page.getByRole('button', { name: 'Mobile', exact: true }).click();
	const previews: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('?/previewPokemon')) previews.push(request.method());
	});
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	const open = page.getByRole('button', { name: 'Browse', exact: true });
	await open.press('Enter');
	const browse = page.getByRole('dialog', { name: 'Browse Pokédex' });
	const search = browse.getByRole('searchbox', { name: 'Name or number' });
	await browse.waitFor();
	await page.keyboard.press('Tab');
	await expect(search).toBeFocused();
	const records = browse.getByRole('form', { name: 'Pokédex results' });
	expect(
		await records
			.locator('.record-button')
			.first()
			.evaluate((el) => getComputedStyle(el).opacity)
	).toBe('1');
	await page.emulateMedia({ reducedMotion: 'reduce' });
	for (const name of ['Bulbasaur', 'Charmander']) {
		await search.fill(name);
		await browse.getByRole('button', { name: `Compare ${name}`, exact: true }).click();
	}
	const dialog = page.getByRole('dialog', { name: 'Compare Pokémon' });
	const table = dialog.getByRole('table', { name: 'Pokémon comparison' });
	await expect(table.getByRole('row', { name: 'Speed 45 65' })).toBeVisible();
	await expect(table.getByRole('row', { name: 'Base stat total 318 309' })).toBeVisible();
	await expect(table.getByRole('row', { name: 'Availability Available Available' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(search).toHaveValue('Charmander');
	const filters = browse.getByRole('button', { name: /^Filters/ });
	await filters.click();
	await expect(records).toBeHidden();
	await browse.getByRole('button', { name: 'Fire', exact: true }).click();
	await page.keyboard.press('Escape');
	await expect(filters).toBeFocused();
	await expect(filters).toContainText('Fire');
	await expect(records).toBeVisible();
	await expect(browse.getByRole('button', { name: 'Compare Charmander' })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await filters.click();
	await browse.getByRole('button', { name: 'Fire', exact: true }).click();
	await browse.getByRole('button', { name: 'Done' }).click();
	await expect(filters).toBeFocused();
	await browse.getByRole('button', { name: 'Remove Bulbasaur from comparison' }).click();
	await search.fill('Squirtle');
	await browse.getByRole('button', { name: 'Compare Squirtle' }).click();
	await expect(table.getByRole('columnheader', { name: 'Squirtle' })).toBeVisible();
	await dialog.getByRole('button', { name: 'Close' }).click();
	await expect(search).toHaveValue('Squirtle');
	await page.keyboard.press('Escape');
	await expect(open).toBeFocused();
	expect(await page.pageErrors()).toEqual([]);
	expect(previews).toEqual([]);
});

async function mockAlerts(page: Page, answer: NotificationPermission = 'granted') {
	await page.addInitScript((permission) => {
		class TestNotification {
			static permission = 'default';
			static async requestPermission() {
				document.documentElement.dataset.asked = 'yes';
				return (this.permission = permission);
			}
			constructor(title: string, options: NotificationOptions) {
				document.documentElement.dataset.alert = `${title}: ${options.body}`;
			}
			close() {
				delete document.documentElement.dataset.alert;
			}
		}
		Object.defineProperty(window, 'Notification', { value: TestNotification });
	}, answer);
}

test('blocking browser alerts leaves the sound switch available', async ({ page }) => {
	await mockAlerts(page, 'denied');
	await signIn(page, 'ben');
	await createSeries(page, 'Private alerts');
	await expect(page.getByRole('heading', { name: 'Private alerts' })).toBeVisible();
	await page.getByRole('button', { name: 'Turn alerts', exact: true }).click();
	const alerts = page.getByRole('switch', { name: 'Browser alerts' });
	await alerts.click();
	await expect(page.getByText(/Alerts blocked/)).toBeVisible();
	await expect(alerts).not.toBeChecked();
	await expect(alerts).toBeDisabled();
	await expect(page.getByRole('switch', { name: 'Turn sound' })).toBeEnabled();
});

test('two trainers reconnect, undo a pick and carry draft history into a scouted gym', async ({
	browser,
	page: host,
	baseURL
}) => {
	test.setTimeout(60_000);
	const guest = await browser.newPage({ baseURL, reducedMotion: 'reduce' });
	try {
		await Promise.all([mockAlerts(host), mockAlerts(guest)]);
		await Promise.all([signIn(host, 'ada'), signIn(guest, 'ben')]);
		await createSeries(host, 'Summit Circuit');
		const invite = await host.getByLabel('Group invite link').inputValue();
		expect(new URL(invite).origin).toBe(baseURL);
		await openPage(guest, invite);
		await guest.getByRole('button', { name: 'Join series', exact: true }).click();
		await expect(host.getByRole('heading', { name: 'Trainers (2)' })).toBeVisible();
		for (const name of ['Charmander', 'Bulbasaur']) {
			await host.getByLabel('Search by name or #').fill(name);
			await host.getByRole('button', { name: 'Preview', exact: true }).click();
			await host.getByRole('button', { name: `Favorite ${name}` }).click();
		}
		const shortlist = host.getByRole('list', { name: 'Shortlist priority' });
		await host.getByRole('button', { name: /^My shortlist/ }).click();
		const add = host.getByLabel('Add a favorite');
		await add.selectOption({ label: 'Charmander' });
		await add.selectOption({ label: 'Bulbasaur' });
		await shortlist.getByRole('button', { name: 'Move Bulbasaur up' }).press('Enter');
		await expect(shortlist.getByRole('listitem').first()).toContainText('Bulbasaur');
		await expect(shortlist.getByRole('button', { name: 'Move Bulbasaur down' })).toBeFocused();
		await expect(guest.getByRole('button', { name: /^My shortlist/ })).toBeVisible();
		await host.getByLabel('Gym name').fill('Ridge');
		await host.getByRole('checkbox', { name: 'Fire', exact: true }).check();
		await host.getByRole('checkbox', { name: 'Rock', exact: true }).check();
		await expect(guest.getByRole('heading', { name: 'Ridge' })).toBeVisible();
		await expect(guest.getByText('Rock', { exact: true }).first()).toBeVisible();
		await host.getByRole('button', { name: 'Start gym' }).click();
		const live = guest.getByRole('link', { name: /Make your pick|Open live draft/ });
		await expect(live).toContainText('0 / 12 picked');
		await expect(guest.getByText(/All six rounds are saved/)).toHaveCount(0);
		await live.click();
		await expect(guest.getByRole('heading', { name: 'Ridge' })).toBeVisible();
		await expect(guest.getByRole('button', { name: 'Pause draft' })).toHaveCount(0);

		await host.emulateMedia({ reducedMotion: 'no-preference' });
		const analysisTrigger = host.getByRole('button', { name: /^Team analysis for Ada/ });
		await expect(analysisTrigger).toHaveAttribute('aria-expanded', 'false');
		await analysisTrigger.focus();
		await host.keyboard.press('Enter');
		await expect(analysisTrigger).toHaveAttribute('aria-expanded', 'true');
		const analysisPanel = host.getByRole('region', { name: /^Team analysis for Ada/ });
		await expect(analysisPanel).toContainText('Type matchups appear after the first pick.');
		const analysisFold = host.locator('.ob-fold').filter({ has: analysisPanel });
		await expect(analysisFold).toHaveCSS('transition-property', 'grid-template-rows, visibility');
		await host.keyboard.press('Space');
		await expect(analysisTrigger).toHaveAttribute('aria-expanded', 'false');
		await expect(analysisPanel).not.toBeVisible();
		await expect(analysisTrigger).toBeFocused();
		await host.emulateMedia({ reducedMotion: 'reduce' });
		await host.keyboard.press('Enter');
		await expect(analysisTrigger).toHaveAttribute('aria-expanded', 'true');
		await expect(analysisPanel).toBeVisible();
		await expect(analysisFold).toHaveCSS('transition-duration', '0s');
		await host.keyboard.press('Space');
		await host.locator('.scrollport').evaluate((node) => (node.scrollTop = 0));

		const turn = (page: Page) => page.locator('.board-banner [role=status]');
		const myPick = /Your pick(?: again)? ·/;
		async function startingOrder() {
			await expect(turn(host)).toHaveText(/Your pick|is picking/);
			await expect(turn(guest)).toHaveText(/Your pick|is picking/);
			return (await turn(host).innerText()).includes('is picking') ? [guest, host] : [host, guest];
		}
		async function preview(player: Page, name: string) {
			await expect(turn(player)).toContainText(myPick);
			await player.getByLabel('Search by name or #').fill(name);
			await player
				.getByRole('form', { name: 'Search matches' })
				.getByRole('button', { name, exact: true })
				.click();
		}
		async function draft(player: Page, name: string) {
			await preview(player, name);
			await player.getByRole('button', { name: `Draft ${name}`, exact: true }).click();
			await expect(player.locator(`li[data-pick="${name}"]`)).toBeVisible();
		}
		const [first, second] = await startingOrder();
		await first.getByRole('button', { name: 'Mobile', exact: true }).click();
		await expect(first.getByLabel('Search by name or #')).toBeInViewport({ ratio: 1 });
		await expect(first.getByRole('button', { name: 'Preview', exact: true })).toBeInViewport({
			ratio: 1
		});
		await first.getByRole('button', { name: 'Desktop', exact: true }).click();
		await expect(turn(second)).toContainText('Your pick in 1 turn');
		await second.getByRole('button', { name: 'Turn alerts', exact: true }).click();
		const alerts = second.getByRole('switch', { name: 'Browser alerts' });
		await expect(alerts).not.toBeChecked();
		await expect(second.locator('html')).not.toHaveAttribute('data-asked');
		await alerts.check();
		await expect(second.locator('html')).toHaveAttribute('data-asked', 'yes');
		await expect(second.locator('html')).not.toHaveAttribute('data-alert');
		await second.getByRole('button', { name: 'Turn alerts', exact: true }).click();
		await second.evaluate(() =>
			Object.defineProperty(document, 'hasFocus', { value: () => false })
		);
		await second.getByText('Draft activity', { exact: true }).click();
		const feed = second.getByRole('list', { name: 'Draft picks, newest first' });
		await expect(feed).toContainText('No picks yet');
		const savedList = host.getByRole('button', { name: 'My shortlist', exact: true });
		await expect(savedList).toBeVisible();
		const shortlistStatus = host.getByRole('status').filter({ hasText: /^2 Pokémon/ });
		await expect(shortlistStatus).toHaveCount(1);
		if (host === first) await expect(shortlistStatus).toContainText('First available: Bulbasaur');
		else await expect(shortlistStatus).not.toContainText('First available:');
		await savedList.click();
		await expect(shortlist.getByRole('listitem').first()).toContainText('Bulbasaur');
		await preview(first, 'Charmander');
		await expect(first.getByRole('button', { name: 'Draft Charmander' })).toBeEnabled();
		await first.setExtraHTTPHeaders(unavailable);
		await preview(first, 'Bulbasaur');
		await expect(first.getByRole('button', { name: 'Retry details' })).toBeVisible();
		await expect(first.getByRole('button', { name: 'Draft Charmander' })).toHaveCount(0);
		await first.emulateMedia({ reducedMotion: 'no-preference' });
		await first.getByRole('button', { name: 'Draft Bulbasaur' }).click();
		await first.setExtraHTTPHeaders({});
		await expect(first.locator('li[data-pick="Bulbasaur"]')).toBeVisible();
		await expect(first.locator('.capture .display')).toBeAttached();
		expect(
			await first.locator('li[data-pick="Bulbasaur"]').evaluate((slot) => ({
				capturing: !!document.querySelector('.capture .display'),
				visible: Array.from(slot.children).every((child) => getComputedStyle(child).opacity === '1')
			}))
		).toEqual({ capturing: true, visible: true });
		await first.emulateMedia({ reducedMotion: 'reduce' });
		await expect(second.locator('li[data-pick="Bulbasaur"]')).toBeVisible();
		await expect(feed).toContainText(/#1 · Round 1.*picked Bulbasaur/);
		await expect(second.locator('html')).toHaveAttribute(
			'data-alert',
			'PokeDrafter: It’s your turn to pick.'
		);
		await second.getByRole('button', { name: 'Turn alerts', exact: true }).click();
		await alerts.uncheck();
		await expect(second.locator('html')).not.toHaveAttribute('data-alert');
		await second.getByText('Turn alerts', { exact: true }).click();
		await expect(turn(first)).toContainText('Your pick in 2 turns');
		await expect(turn(second)).toContainText('You pick twice in a row');
		await host.getByRole('button', { name: 'Pause draft' }).click();
		await expect(turn(guest)).toContainText('picks when the host resumes');
		await host.getByRole('button', { name: 'Undo last pick' }).click();
		await host.getByRole('button', { name: 'Confirm undo' }).click();
		await expect(guest.getByText('0 / 12 picked', { exact: true })).toBeVisible();
		await expect(turn(guest)).toContainText('picks when the host resumes');
		await expect(guest.locator('.party li[data-pick]')).toHaveCount(0);
		await expect(feed).toContainText('No picks yet');
		await host.getByRole('button', { name: 'Resume draft' }).click();
		await expect(turn(first)).toContainText(myPick);
		await expect(turn(second)).toContainText('is picking');
		const order = [first, second, second, first];
		const species = [
			'Bulbasaur',
			'Charmander',
			'Squirtle',
			'Eevee',
			'Pikachu',
			'Snorlax',
			'Gengar',
			'Abra',
			'Dratini',
			'Pidgey',
			'Oddish'
		];
		await second.context().setOffline(true);
		await expect(second.getByText(/Live updates are unavailable/)).toBeVisible();
		for (const [index, name] of species.entries()) {
			const player = order[index % order.length];
			await draft(player, name);
			if (index === 0) {
				await second.context().setOffline(false);
				await expect(second.getByText('While you were away')).toBeVisible();
				await expect(
					second.getByRole('status').filter({ hasText: 'While you were away' })
				).toContainText(/#1 · .* picked Bulbasaur/);
				await second.getByRole('button', { name: 'Dismiss recap' }).click();
				await expect(second.getByText('While you were away')).toHaveCount(0);
			}
			const other = player === first ? second : first;
			await expect(other.locator(`li[data-pick="${name}"]`)).toBeVisible();
			if (index === (host === second ? 0 : 2)) {
				await savedList.click();
				await expect(shortlist.getByRole('listitem').first()).toContainText('Taken');
				await shortlist.getByRole('button', { name: 'Preview Bulbasaur from shortlist' }).click();
				await expect(host.locator('.dex-taken')).toBeVisible();
				await expect(host.getByRole('button', { name: 'Draft Bulbasaur' })).toHaveCount(0);
			}
		}
		// Let Realtime render results and unmount the Pokédex before the final POST returns.
		await first.emulateMedia({ reducedMotion: 'no-preference' });
		const release = Promise.withResolvers<void>();
		await first.route(
			/\?\/draftPokemon$/,
			async (route) => {
				const response = await route.fetch();
				await release.promise;
				await route.fulfill({ response });
			},
			{ times: 1 }
		);
		try {
			await draft(first, 'Lapras');
			await expect(first.getByRole('region', { name: 'Pokédex' })).toHaveCount(0);
		} finally {
			release.resolve();
		}
		await expect(first.locator('.capture .display')).toBeAttached();
		await first.emulateMedia({ reducedMotion: 'reduce' });
		for (const page of [host, guest]) {
			await expect(turn(page)).toContainText('All 12 picks saved');
			await expect(page.locator('.party li[data-pick]')).toHaveCount(12);
		}
		await host.getByRole('button', { name: 'Mobile', exact: true }).click();
		const win = host.getByRole('button', { name: 'Win for Ben' });
		const beforeWin = await win.boundingBox();
		await win.click();
		await expect(guest.getByText('Win · Badge earned')).toBeVisible();
		await expect(host.getByRole('status').filter({ hasText: 'Ben:' })).toContainText('Saved');
		await expect(win).toBeDisabled();
		expect((await win.boundingBox())?.x).toBe(beforeWin?.x);
		await host.getByRole('button', { name: 'Loss for Ben' }).click();
		await expect(guest.getByText('Loss', { exact: true })).toBeVisible();
		await expect(guest.getByText('Win · Badge earned')).toHaveCount(0);
		await host.getByRole('button', { name: 'Clear for Ben' }).click();
		await expect(guest.getByRole('status').filter({ hasText: 'Ben:' })).toContainText('Pending');
		await host.getByRole('button', { name: 'Loss for Ben' }).click();
		await expect(guest.getByText('Loss', { exact: true })).toBeVisible();
		await host.getByRole('button', { name: 'Desktop', exact: true }).click();
		await expect(feed.getByRole('listitem').first()).toContainText(/#12 · Round 6.*Lapras/);
		await host.getByRole('button', { name: 'Win for Ada' }).click();
		await expect(guest.getByText('Win · Badge earned')).toBeVisible();
		const teams = guest.locator('.party li[data-pick]');
		const ridgeTeams = await teams.allTextContents();

		for (const page of [host, guest]) {
			await page.getByRole('link', { name: /Back to series and gym history/ }).click();
		}
		await expect(host.getByRole('button', { name: /^My shortlist/ })).toBeVisible();
		const rules = guest.getByRole('button', { name: 'Draft rules', exact: true });
		await rules.press('Enter');
		await expect(rules).toHaveAttribute('aria-expanded', 'true');
		await expect(guest.getByRole('region', { name: 'Draft rules', exact: true })).toBeVisible();
		const adaProfile = guest.getByRole('button', { name: 'View Ada’s trainer profile' });
		await adaProfile.click();
		const profile = guest.getByRole('dialog', { name: 'Trainer profile' });
		await profile.getByText('Specialty collection · 2/18').click();
		await expect(profile.getByRole('heading', { name: 'Badge case · 1' })).toBeVisible();
		await expect(profile.getByText('Fire collected')).toBeVisible();
		await profile.getByRole('button', { name: 'Close' }).click();
		await expect(adaProfile).toBeFocused();
		const benProfile = guest.getByRole('button', { name: 'View Ben’s trainer profile' });
		await benProfile.click();
		await expect(profile.getByText('Specialty collection · 0/18')).toBeVisible();
		await guest.keyboard.press('Escape');
		await expect(profile).not.toBeVisible();
		await expect(benProfile).toBeFocused();
		await host.getByRole('checkbox', { name: 'Water', exact: true }).check();
		await expect(guest.getByRole('heading', { name: 'Water Gym' })).toBeVisible();
		await host.getByRole('button', { name: 'Start gym' }).click();
		await guest.getByRole('link', { name: /Gym 2 · Water Gym/ }).click();
		await expect(guest.getByText('Scout the gym')).toBeVisible();
		const [opener, next] = await startingOrder();
		await expect(teams).toHaveCount(0);
		await draft(opener, 'Vulpix');
		await expect(turn(next)).toContainText(myPick);
		await next.getByLabel('Search by name or #').fill('Bulbasaur');
		await next
			.getByRole('form', { name: 'Search matches' })
			.getByRole('button', { name: /Bulbasaur$/ })
			.click();
		await expect(
			next.getByRole('button', { name: /Gym 1: Ridge · Round 1 · Pick 1/ })
		).toBeDisabled();
		await expect(next.getByRole('button', { name: 'Draft Bulbasaur' })).toHaveCount(0);

		await guest.getByRole('link', { name: /Summit Circuit/ }).click();
		await guest.getByRole('link', { name: /Gym 1 · Ridge/ }).click();
		await expect(turn(guest)).toContainText('All 12 picks saved');
		await expect(teams).toHaveText(ridgeTeams);
		await expect(guest.getByRole('listitem').filter({ hasText: 'Ben (you)' })).toContainText(
			'Loss'
		);
	} finally {
		await guest.close();
	}
});
