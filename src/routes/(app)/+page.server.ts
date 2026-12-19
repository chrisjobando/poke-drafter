import { redirect } from '@sveltejs/kit';
import { afterAuth } from '#lib/db/schema/SeriesSchema.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => redirect(303, afterAuth(url));
