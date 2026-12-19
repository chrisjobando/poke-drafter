import { catalog, findSpecies } from './catalog.ts';
import { toPokeApiSlug } from '#lib/utils.ts';

// These forms are opponents only. They must never enter the draftable species index.
export const scoutingForms = [
	{ id: 10008, name: 'Heat Rotom', type: ['Electric', 'Fire'] },
	{ id: 10009, name: 'Wash Rotom', type: ['Electric', 'Water'] },
	{ id: 10012, name: 'Mow Rotom', type: ['Electric', 'Grass'] },
	{ id: 10100, name: 'Alolan Raichu', type: ['Electric', 'Psychic'] }
];

export function findOpponent(name: string) {
	return (
		findSpecies(name) ??
		scoutingForms.find((form) => toPokeApiSlug(form.name) === toPokeApiSlug(name))
	);
}

export function opponentById(id: number) {
	const opponent = catalog.get(id) ?? scoutingForms.find((form) => form.id === id);
	if (!opponent) throw new Error(`Unknown gym opponent ID: ${id}`);
	return opponent;
}

export interface Scouting {
	types: string[];
	leader: string | null;
	levelCap: number | null;
	team: ReturnType<typeof opponentById>[];
}

// Base-mod lineups from https://pixelmonmod.com/wiki/Gym. The leader's level is not a challenger cap.
export const pixelmonGyms = new Map([
	[
		'Dragon',
		{
			leader: 'Pulao',
			team: ['Dragonite', 'Garchomp', 'Haxorus', 'Salamence', 'Kommo-o', 'Dragapult']
		}
	],
	[
		'Electric',
		{
			leader: 'Tesla',
			team: ['Magnezone', 'Wash Rotom', 'Alolan Raichu', 'Luxray', 'Electivire', 'Manectric']
		}
	],
	[
		'Fairy',
		{
			leader: 'Rosalind',
			team: ['Mawile', 'Tapu Fini', 'Grimmsnarl', 'Togekiss', 'Azumarill', 'Florges']
		}
	],
	[
		'Fire',
		{
			leader: 'Pyra',
			team: ['Torkoal', 'Charizard', 'Arcanine', 'Volcarona', 'Heat Rotom', 'Blaziken']
		}
	],
	[
		'Ghost',
		{
			leader: 'Marisol',
			team: ['Mimikyu', 'Gengar', 'Jellicent', 'Aegislash', 'Chandelure', 'Banette']
		}
	],
	[
		'Grass',
		{
			leader: 'Heath',
			team: ['Ferrothorn', 'Mow Rotom', 'Amoonguss', 'Decidueye', 'Ludicolo', 'Venusaur']
		}
	],
	[
		'Ground',
		{
			leader: 'Clayton',
			team: ['Excadrill', 'Garchomp', 'Gastrodon', 'Mamoswine', 'Hippowdon', 'Camerupt']
		}
	],
	[
		'Ice',
		{
			leader: 'Frostine',
			team: ['Weavile', 'Mamoswine', 'Frosmoth', 'Lapras', 'Glaceon', 'Abomasnow']
		}
	],
	[
		'Steel',
		{ leader: 'Ferrum', team: ['Mawile', 'Magnezone', 'Excadrill', 'Aegislash', 'Corviknight'] }
	],
	[
		'Water',
		{
			leader: 'Nereus',
			team: ['Pelipper', 'Swampert', 'Greninja', 'Ludicolo', 'Toxapex', 'Barraskewda']
		}
	]
]);
