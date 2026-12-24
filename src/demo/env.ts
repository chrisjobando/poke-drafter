import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	PUBLIC_LOCAL_PREVIEW: { public: true, static: true, schema: () => false }
});
