import { SvelteSet } from 'svelte/reactivity';
import { catalog } from '#lib/series/catalog.ts';

export type Favorites = ReturnType<typeof createFavorites>;

export function createFavorites(trainerId: () => string) {
	const list = createSpeciesList(() => `pokedrafter:favorites:${trainerId()}`, 'Favorites');
	return {
		get ids() {
			return list.ids;
		},
		get warning() {
			return list.warning;
		},
		toggle(id: number) {
			const ids = list.ids;
			list.save(ids.includes(id) ? ids.filter((saved) => saved !== id) : [id, ...ids]);
		}
	};
}

export function createShortlist(trainerId: () => string, gym: () => string) {
	return createSpeciesList(() => `pokedrafter:shortlist:${trainerId()}:${gym()}`, 'Shortlist');
}

function createSpeciesList(storageKey: () => string, label: string) {
	const key = $derived(storageKey());
	let ids = $state<number[]>([]);
	let warning = $state('');

	function warn(error: unknown) {
		console.warn(`${label} unavailable in browser storage`, error);
		warning = `${label} changes only apply to this tab right now.`;
	}

	function load(value: string | null) {
		const saved: unknown = value ? JSON.parse(value) : [];
		if (!Array.isArray(saved) || !saved.every((id) => typeof id === 'number' && catalog.has(id))) {
			throw new Error('Invalid saved species IDs');
		}
		ids = [...new SvelteSet<number>(saved)];
		warning = '';
	}

	$effect(() => {
		const storageKey = key;
		function sync(event?: StorageEvent) {
			if (event?.key && event.key !== storageKey) return;
			try {
				load(localStorage.getItem(storageKey));
			} catch (error) {
				if (!event) ids = [];
				warn(error);
			}
		}
		sync();
		window.addEventListener('storage', sync);
		return () => window.removeEventListener('storage', sync);
	});
	return {
		get ids() {
			return ids;
		},
		get warning() {
			return warning;
		},
		save(next: number[]) {
			ids = next;
			try {
				localStorage.setItem(key, JSON.stringify(ids));
				warning = '';
			} catch (error) {
				warn(error);
			}
		}
	};
}
