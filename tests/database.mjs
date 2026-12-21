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
for (const name of ['Ada', 'Ben', 'Cam']) {
	const id = crypto.randomUUID();
	const email = `${name.toLowerCase()}@example.invalid`;
	trainers.set(email, { sub: id, email });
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
		return { error: null };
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
			async signUp({ email, options }) {
				if (trainers.has(email)) throw new Error('Test account already exists');
				const sub = crypto.randomUUID();
				await db.query('insert into auth.users values ($1)', [sub]);
				trainers.set(email, { sub, email });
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
						series: [
							`select s.*,
								(select jsonb_agg(to_jsonb(m) || jsonb_build_object('trainers',
									jsonb_build_object('trainer_portraits', to_jsonb(p))))
								 from series_members m left join trainer_portraits p on p.trainer_id=m.trainer_id
								 where m.series_id=s.id) series_members,
								coalesce((select jsonb_agg(to_jsonb(g) || jsonb_build_object(
									'series_turns', (select jsonb_agg(t) from series_turns t where t.gym_id=g.id),
									'series_gym_results', coalesce((select jsonb_agg(r) from series_gym_results r where r.gym_id=g.id),'[]')))
								 from series_gyms g where g.series_id=s.id),'[]') series_gyms
							from series s where s.id=$1`,
							[filters.id]
						]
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
