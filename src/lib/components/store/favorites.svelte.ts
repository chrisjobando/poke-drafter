import { SvelteSet } from 'svelte/reactivity';
import { catalog } from '#lib/series/catalog.ts';

export type Favorites = ReturnType<typeof createFavorites>;

export function createFavorites(trainerId: () => string) {
	const key = $derived(`pokedrafter:favorites:${trainerId()}`);
	let ids = $state<number[]>([]);
	let warning = $state('');

	function warn(error: unknown) {
		console.warn('Pokédex favorites unavailable in browser storage', error);
		warning = 'Favorites are only available in this tab right now.';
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
		toggle(id: number) {
			ids = ids.includes(id) ? ids.filter((saved) => saved !== id) : [id, ...ids];
			try {
				localStorage.setItem(key, JSON.stringify(ids));
				warning = '';
			} catch (error) {
				warn(error);
			}
		}
	};
}
