import type { Database } from '../types';

type Tables = Database['public']['Tables'];

export type ITrainer = Tables['trainers']['Row'];
export type IPokemon = Tables['pokemon']['Row'];
export type ITeam = Tables['teams']['Row'];
export type IDraft = Tables['drafts']['Row'];

// A Pokémon as looked up from PokeAPI, before it is drafted
export type IPokemonDetails = Pick<
	IPokemon,
	'avatar_url' | 'name' | 'pokemon_id' | 'type' | 'weakness'
> & { evolution_chain: string[] };

export interface IOtherTrainer {
	teamPokemonData: IPokemon[];
	trainerData: ITrainer;
	trainerTeamId?: string;
}
