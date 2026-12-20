import type { Database } from '../types';
import type { Portrait } from './PortraitSchema.ts';

export type ITrainer = Pick<
	Database['public']['Tables']['trainers']['Row'],
	'id' | 'display_name'
> & {
	portrait: Portrait;
};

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
