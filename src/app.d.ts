import type {
	IDraft,
	IOtherTrainer,
	IPokemon,
	ITeam,
	ITrainer
} from '#lib/db/schema/DatabaseTypes.ts';
import type { Database } from '#lib/db/types.ts';
import type { JwtPayload, SupabaseClient } from '@supabase/supabase-js';

declare global {
	namespace App {
		interface Locals {
			supabase: SupabaseClient<Database>;
			getClaims: () => Promise<JwtPayload | null>;
			getTrainer: () => Promise<ITrainer | null>;
			getDraft: () => Promise<IDraft | null>;
			getTeam: (activeGym: string, trainerId: string) => Promise<ITeam>;
			getTeamPokemon: (teamId: string) => Promise<IPokemon[]>;
			getOtherTrainers: (activeGymId: string, trainerId: string) => Promise<IOtherTrainer[]>;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Error {}
		// interface Platform {}
	}
}

export {};
