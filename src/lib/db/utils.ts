import { flattenError } from 'zod';
import type { ZodError } from 'zod';

export const success = <T extends Record<string, unknown> = Record<never, never>>(
	message: string,
	data?: T
) => ({ success: true as const, message, ...data }) as { success: true; message: string } & T;

// `errors?: undefined` keeps faults with and without field errors distinct; otherwise TypeScript
// merges them into the narrower type and `form.errors` disappears from the generated ActionData
type Fault<T> = Omit<{ errors?: undefined }, keyof T> & { success: false; message: string } & T;

export const fault = <T extends Record<string, unknown> = Record<never, never>>(
	message: string,
	data?: T
) => ({ success: false as const, message, ...data }) as Fault<T>;

/** The first error message for each invalid field */
export const formatError = <T>(zodError: ZodError<T>) => {
	const { fieldErrors } = flattenError(zodError);

	return Object.fromEntries(
		Object.entries(fieldErrors).map(([field, messages]) => [field, (messages as string[])[0]])
	) as { [K in keyof T]?: string };
};
