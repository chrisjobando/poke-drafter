import { createClient } from '@supabase/supabase-js';
import { defaultPortrait } from '#lib/db/schema/PortraitSchema.ts';
import type { Database } from '#lib/db/types.ts';

export function seriesLocals(id: string, fetch: typeof globalThis.fetch): App.Locals {
	return {
		getClaims: async () => ({
			sub: id,
			iss: 'fixture',
			aud: 'authenticated',
			role: 'authenticated',
			aal: 'aal1',
			session_id: id,
			exp: 1,
			iat: 0
		}),
		getTrainer: async () => ({ id, display_name: 'Trainer', portrait: defaultPortrait }),
		supabase: createClient<Database>('https://example.invalid', 'fixture', {
			auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
			global: { fetch }
		})
	};
}
