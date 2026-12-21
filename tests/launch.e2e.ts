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
	if (!(await field.isVisible())) await page.getByText('Host a series', { exact: true }).click();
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
	await expect(page.locator('header summary')).toHaveText('Profile menu for Ada');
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
	await expect(page.locator('header summary')).toHaveText('Profile menu for Ada');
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
	await expect(page.locator('header summary')).toHaveText('Profile menu for Rin');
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
		const preview = portrait.locator('svg');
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
	const avatar = page.locator('header summary');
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
	await page.locator('label[title="Violet"]').click();
	await page.getByText('Customize portrait').click();
	await page.getByRole('button', { name: 'Save profile' }).click();
	await expect(page.getByText('Trainer profile saved.')).toBeVisible();
	await expect(avatar).toHaveText('Profile menu for Sage');
	await expect(avatar.locator('svg')).toHaveJSProperty(
		'innerHTML',
		await page.locator('form.ob-surface svg[viewBox="0 0 32 32"]').innerHTML()
	);
	await page.reload();
	await expect(page.getByLabel('Preview size')).toHaveText(/× [1-9]/);
	await expect(page.getByLabel('Trainer name')).toHaveValue('Sage');
	await page.getByText('Customize portrait').click();
	await expect(page.getByRole('radio', { name: 'Violet' })).toBeChecked();
	await page.getByRole('button', { name: 'Mobile', exact: true }).click();
	await page.getByRole('heading', { name: 'Appearance' }).waitFor();
	await page.getByText('Dark', { exact: true }).click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await avatar.click();
	await page.getByRole('banner').click({ position: { x: 8, y: 8 } });
	await expect(menu).toBeHidden();
	await avatar.click();
	await menu.getByRole('button', { name: 'Sign out' }).click();
	await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
	await expect(avatar).toHaveCount(0);
	await expect(page.getByRole('banner').getByRole('radio', { name: 'Dark mode' })).toBeChecked();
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
	await page.locator('header summary').click();
	await page.getByRole('button', { name: 'Sign out' }).click();
	await page.getByRole('button', { name: 'Continue with Discord' }).click();
	await expect(page.getByRole('heading', { name: 'My series' })).toBeVisible();
	expect(await (await page.request.get('/_test/claims')).json()).toEqual(before);
	await expect(page.locator('header summary')).toHaveText('Profile menu for Ada');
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
	await page.getByText('Turn alerts', { exact: true }).click();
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
		await host.getByText('My shortlist', { exact: true }).click();
		const add = host.getByLabel('Add a favorite');
		await add.selectOption({ label: 'Charmander' });
		await add.selectOption({ label: 'Bulbasaur' });
		await shortlist.getByRole('button', { name: 'Move Bulbasaur up' }).press('Enter');
		await expect(shortlist.getByRole('listitem').first()).toContainText('Bulbasaur');
		await expect(shortlist.getByRole('button', { name: 'Move Bulbasaur down' })).toBeFocused();
		await expect(guest.getByText('My shortlist', { exact: true })).toBeVisible();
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
		await second.getByText('Turn alerts', { exact: true }).click();
		const alerts = second.getByRole('switch', { name: 'Browser alerts' });
		await expect(alerts).not.toBeChecked();
		await expect(second.locator('html')).not.toHaveAttribute('data-asked');
		await alerts.check();
		await expect(second.locator('html')).toHaveAttribute('data-asked', 'yes');
		await expect(second.locator('html')).not.toHaveAttribute('data-alert');
		await second.evaluate(() =>
			Object.defineProperty(document, 'hasFocus', { value: () => false })
		);
		await second.getByText('Draft activity', { exact: true }).click();
		const feed = second.getByRole('list', { name: 'Draft picks, newest first' });
		await expect(feed).toContainText('No picks yet');
		const savedList = host.getByText(/My shortlist · 2/);
		await expect(savedList).toBeVisible();
		await savedList.click();
		await expect(shortlist.getByRole('listitem').first()).toContainText('Bulbasaur');
		await preview(first, 'Charmander');
		await expect(first.getByRole('button', { name: 'Draft Charmander' })).toBeEnabled();
		await first.setExtraHTTPHeaders(unavailable);
		await preview(first, 'Bulbasaur');
		await expect(first.getByRole('button', { name: 'Retry details' })).toBeVisible();
		await expect(first.getByRole('button', { name: 'Draft Charmander' })).toHaveCount(0);
		await first.getByRole('button', { name: 'Draft Bulbasaur' }).click();
		await first.setExtraHTTPHeaders({});
		await expect(first.locator('li[data-pick="Bulbasaur"]')).toBeVisible();
		await expect(second.locator('li[data-pick="Bulbasaur"]')).toBeVisible();
		await expect(feed).toContainText(/#1 · Round 1.*picked Bulbasaur/);
		await expect(second.locator('html')).toHaveAttribute(
			'data-alert',
			'PokeDrafter: It’s your turn to pick.'
		);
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
		await expect(host.getByText('My shortlist', { exact: true })).toBeVisible();
		await guest.getByRole('button', { name: 'View Ada’s trainer profile' }).click();
		const profile = guest.getByRole('dialog', { name: 'Trainer profile' });
		await profile.getByText('Specialty collection · 2/18').click();
		await expect(profile.getByRole('heading', { name: 'Badge case · 1' })).toBeVisible();
		await expect(profile.getByText('Fire collected')).toBeVisible();
		await profile.getByRole('button', { name: 'Close' }).click();
		await guest.getByRole('button', { name: 'View Ben’s trainer profile' }).click();
		await expect(profile.getByText('Specialty collection · 0/18')).toBeVisible();
		await profile.getByRole('button', { name: 'Close' }).click();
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
