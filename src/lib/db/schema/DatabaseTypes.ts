import type { Database } from '../types';

type Tables = Database['public']['Tables'];

export type ITrainer = Tables['trainers']['Row'];
export type IPokemon = Tables['pokemon']['Row'];
export type ITeam = Tables['teams']['Row'];
export type IDraft = Tables['drafts']['Row'];

export interface EvolutionStage {
	name: string;
	next: EvolutionStage[];
}

// The preview retains the branch structure; drafted rows store the flat list of names.
export type IPokemonDetails = Pick<
	IPokemon,
	'avatar_url' | 'name' | 'pokemon_id' | 'type' | 'weakness'
> & { evolutionFamily: EvolutionStage | null };

export type TeamPokemon = Pick<IPokemon, 'name' | 'avatar_url' | 'type'>;

export interface IOtherTrainer {
	teamPokemonData: IPokemon[];
	trainerData: ITrainer;
	trainerTeamId?: string;
}
