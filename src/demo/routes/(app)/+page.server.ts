import { fail, type Actions, type Cookies, type RequestEvent } from '@sveltejs/kit';
import { fault, success } from '#lib/db/utils.ts';
import {
	draftSchema,
	isPhase,
	pick,
	PickError,
	preset,
	preview,
	startDraft,
	type DemoDraft
} from '../../draft.ts';

const key = 'pokedrafter-demo';

function save(cookies: Cookies, draft: DemoDraft) {
	cookies.set(key, JSON.stringify(draft), { path: '/', secure: false, sameSite: 'strict' });
}

export function load({ cookies }: RequestEvent) {
	const value = cookies.get(key);
	if (!value) return { draft: preset('pick') };
	try {
		return { draft: draftSchema.parse(JSON.parse(value)) };
	} catch (error) {
		console.warn('Resetting invalid demo state', error);
		cookies.delete(key, { path: '/', secure: false });
		return { draft: preset('pick'), warning: 'The saved demo was invalid and has been reset.' };
	}
}

export const actions: Actions = {
	phase: async ({ request, cookies }: RequestEvent) => {
		const body = await request.formData();
		const phase = body.has('reset') ? 'pick' : body.get('phase');
		if (phase !== 'start' && !isPhase(phase)) return fail(400, fault('Choose a demo phase.'));
		save(cookies, phase === 'start' ? startDraft() : preset(phase));
		return success('');
	},
	previewPokemon: async ({ request }: RequestEvent) => {
		const name = (await request.formData()).get('pokemon_name');
		const selectedPokemon = typeof name === 'string' && preview(name);
		if (!selectedPokemon) return fail(400, fault('This species isn’t in the demo catalog.'));
		return success('', { selectedPokemon });
	},
	draftPokemon: async (event: RequestEvent) => {
		const name = (await event.request.formData()).get('pokemon_name');
		if (typeof name !== 'string') return fail(400, fault('Choose a Pokémon.'));
		return makePick(event, name);
	},
	step: (event: RequestEvent) => makePick(event)
};

function makePick(event: RequestEvent, name?: string) {
	const { draft } = load(event);
	try {
		save(event.cookies, pick(draft, name));
	} catch (error) {
		if (error instanceof PickError) return fail(409, fault(error.message));
		throw error;
	}
	return success('');
}
