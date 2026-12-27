import { defineEnvVars } from '@sveltejs/kit/env';
import { z } from 'zod';

export const variables = defineEnvVars({
	PUBLIC_SENTRY_DSN: {
		public: true,
		static: true,
		schema: z.string().default('')
	},
	PUBLIC_LOCAL_PREVIEW: {
		public: true,
		static: true,
		schema: z
			.enum(['true', 'false'])
			.default('false')
			.transform((value) => value === 'true')
	},
	PUBLIC_SUPABASE_ANON_KEY: { public: true, static: true },
	PUBLIC_SUPABASE_URL: { public: true, static: true }
});
