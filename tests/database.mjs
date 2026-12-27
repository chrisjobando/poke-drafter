import { readdir, readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
await db.exec(`
	create role anon;
	create role authenticated;
	create role service_role;
	create schema auth;
	create table auth.users (id uuid primary key);
	create function auth.uid() returns uuid language sql stable as
		$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
	grant usage on schema auth to authenticated, anon;
	create publication supabase_realtime;
`);
const migrations = 'supabase/migrations';
for (const file of (await readdir(migrations)).filter((name) => name.endsWith('.sql')).sort()) {
	await db.exec(await readFile(`${migrations}/${file}`, 'utf8'));
}

const trainers = new Map();
const identities = new Map();
const oauthCodes = new Map();
for (const name of ['Ada', 'Ben', 'Cam', 'Dex', 'Eve']) {
	const id = crypto.randomUUID();
	const email = `${name.toLowerCase()}@example.invalid`;
	trainers.set(email, { sub: id, email });
	identities.set(id, new Set(['email']));
	await db.query('insert into auth.users values ($1)', [id]);
	await db.query('insert into trainers(auth_id, display_name) values ($1, $2)', [id, name]);
}

let mail;
export function confirmationLink() {
	return mail?.link;
}

function queueMail(email, redirectTo, origin) {
	const link = new URL(redirectTo);
	if (link.origin !== origin) throw new Error('Unexpected confirmation origin');
	const code = crypto.randomUUID();
	link.searchParams.set('code', code);
	mail = { code, email, link: link.href };
}

const listeners = new Set();
export function subscribe(response) {
	response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
	response.write(': connected\n\n');
	listeners.add(response);
	response.on('close', () => listeners.delete(response));
}

function notify(table, row) {
	for (const client of listeners) client.write(`data: ${JSON.stringify({ table, row })}\n\n`);
}

export const isBrowser = () => false;
export const claimsFor = (email) => trainers.get(email) ?? null;
export function createServerClient(url, key, { cookies }) {
	const email = cookies.getAll().find((cookie) => cookie.name === 'test-trainer')?.value;
	const claims = claimsFor(email);
	function signIn(email) {
		if (!trainers.has(email)) throw new Error('Unknown test trainer');
		cookies.setAll([{ name: 'test-trainer', value: email, options: { secure: false } }], {});
		return { data: { user: { id: trainers.get(email).sub, email } }, error: null };
	}
	async function startOAuth({ provider, options }, linking) {
		if (!['google', 'discord'].includes(provider)) throw new Error('Unexpected OAuth provider');
		if (linking && !claims) throw new Error('Expected an authenticated linking request');
		if (cookies.getAll().some((cookie) => cookie.name === 'test-oauth-unavailable')) {
			return { data: { url: null }, error: { code: 'provider_disabled' } };
		}
		const callback = new URL(options.redirectTo);
		if (callback.origin !== url || !options.skipBrowserRedirect) {
			throw new Error('Unexpected OAuth callback or browser redirect');
		}
		const email = linking
			? claims.email
			: provider === 'discord'
				? 'ada@example.invalid'
				: `${crypto.randomUUID()}@example.invalid`;
		const code = crypto.randomUUID();
		oauthCodes.set(code, { email, provider });
		callback.searchParams.set('code', code);
		return { data: { url: callback.href }, error: null };
	}
	const query = (sql, values) =>
		db.transaction(async (tx) => {
			await tx.exec('set local role authenticated');
			await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [claims.sub]);
			return (await tx.query(sql, values)).rows;
		});
	return {
		auth: {
			async getClaims() {
				return { data: claims ? { claims } : null };
			},
			async signInWithPassword({ email }) {
				return signIn(email);
			},
			async signInWithOAuth(credentials) {
				return startOAuth(credentials, false);
			},
			async linkIdentity(credentials) {
				return startOAuth(credentials, true);
			},
			async getUserIdentities() {
				if (!claims) throw new Error('Expected an authenticated identity lookup');
				return {
					data: {
						identities: [...(identities.get(claims.sub) ?? [])].map((provider) => ({
							provider
						}))
					},
					error: null
				};
			},
			async signUp({ email, options }) {
				if (trainers.has(email)) throw new Error('Test account already exists');
				const sub = crypto.randomUUID();
				await db.query('insert into auth.users values ($1)', [sub]);
				trainers.set(email, { sub, email });
				identities.set(sub, new Set(['email']));
				queueMail(email, options.emailRedirectTo, url);
				return { data: { session: null }, error: null };
			},
			async signOut() {
				cookies.setAll(
					[{ name: 'test-trainer', value: '', options: { secure: false, maxAge: 0 } }],
					{}
				);
				return { error: null };
			},
			async resetPasswordForEmail(email, { redirectTo }) {
				queueMail(email, redirectTo, url);
				return { error: null };
			},
			async exchangeCodeForSession(code) {
				const oauth = oauthCodes.get(code);
				if (oauth) {
					oauthCodes.delete(code);
					if (!trainers.has(oauth.email)) {
						const sub = crypto.randomUUID();
						await db.query('insert into auth.users values ($1)', [sub]);
						trainers.set(oauth.email, { sub, email: oauth.email });
						identities.set(sub, new Set());
					}
					identities.get(trainers.get(oauth.email).sub).add(oauth.provider);
					return signIn(oauth.email);
				}
				if (!mail || code !== mail.code) return { error: { code: 'expired' } };
				const { email } = mail;
				mail = undefined;
				return signIn(email);
			},
			async updateUser({ password }) {
				if (!claims || !password) throw new Error('Expected an authenticated password change');
				return { error: null };
			}
		},
		from(table) {
			const filters = {};
			return {
				select() {
					return this;
				},
				eq(field, value) {
					filters[field] = value;
					return this;
				},
				async maybeSingle() {
					const reads = {
						trainers: [
							`select t.id, t.display_name, to_jsonb(p) trainer_portraits
							from trainers t left join trainer_portraits p on p.trainer_id=t.id
							where t.auth_id=$1`,
							[filters.auth_id]
						],
						series_gyms: [
							'select id from series_gyms where series_id=$1 and id=$2',
							[filters.series_id, filters.id]
						],
						series: ['select id from series where id=$1', [filters.id]]
					};
					const [sql, values] = reads[table];
					return { data: (await query(sql, values))[0] ?? null };
				}
			};
		},
		async rpc(name, args = {}) {
			if (name === 'series_overview')
				return { data: await query('select * from series_overview()', []) };
			const keys = Object.keys(args);
			if (![name, ...keys].every((key) => /^[a-z_]+$/.test(key))) throw new Error('Invalid RPC');
			const params = keys.map((key, i) => `${key} => $${i + 1}`).join(', ');
			const values = keys.map((key) =>
				key === 'portrait' ? JSON.stringify(args[key]) : args[key]
			);
			let result;
			try {
				[result] = await query(`select public.${name}(${params}) as data`, values);
			} catch (error) {
				if (!error.code) throw error;
				return { error };
			}
			if (name === 'record_gym_result') {
				notify('series_gym_results', { series_id: args.target_id, gym_id: args.target_gym });
			} else if (
				[
					'join_series',
					'manage_series',
					'share_gym_preview',
					'start_series_gym',
					'start_scouted_gym',
					'control_series_draft',
					'pick_series_species',
					'finish_series'
				].includes(name)
			) {
				const id = name === 'join_series' ? result.data : args.target_id;
				const [row] = await query('select id, revision from series where id=$1', [id]);
				notify('series', row);
			}
			return result;
		}
	};
}

export function createBrowserClient() {
	throw new Error('Browser client requested on server');
}
