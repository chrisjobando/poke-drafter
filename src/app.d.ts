import type { ITrainer } from '#lib/db/schema/DatabaseTypes.ts';
import type { Database } from '#lib/db/types.ts';
import type { JwtPayload, SupabaseClient } from '@supabase/supabase-js';

declare global {
	namespace App {
		interface Locals {
			supabase: SupabaseClient<Database>;
			getClaims: () => Promise<JwtPayload | null>;
			getTrainer: () => Promise<ITrainer | null>;
		}
		// interface PageData {}
		// interface PageState {}
		interface Error {
			referenceId?: string;
		}
		// interface Platform {}
	}
}

export {};
