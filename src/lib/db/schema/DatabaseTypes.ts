import type { Database } from '../types';

export type ITrainer = Database['public']['Tables']['trainers']['Row'];

export interface EvolutionStage {
	name: string;
	next: EvolutionStage[];
	requirements?: string[];
}

export interface TeamPokemon {
	name: string;
	avatar_url: string | null;
	type: string[];
}

export interface IPokemonDetails extends TeamPokemon {
	abilities?: { name: string; hidden: boolean }[];
	weakness: string[];
	evolutionFamily: EvolutionStage | null;
}
