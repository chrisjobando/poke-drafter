import { describe, expect, it } from 'vitest';
import type { ZodType } from 'zod';
import { CreateTrainerSchema, RegisterSchema } from './schema/UserSchema.ts';
import { formatError } from './utils.ts';

function errorsFor(schema: ZodType, data: unknown) {
	const { error } = schema.safeParse(data);
	if (!error) throw new Error('Expected validation to fail');
	return formatError(error);
}

describe('formatError', () => {
	it('maps each failing field to its first error message', () => {
		const errors = errorsFor(RegisterSchema, {
			email: 'not-an-email',
			password: '123',
			confirm_password: '123'
		});

		expect(errors).toEqual({
			email: 'Email is not valid',
			password: 'Password must be at least 6 characters',
			confirm_password: 'Password must be at least 6 characters'
		});
	});

	it('reports mismatched passwords on confirm_password', () => {
		const errors = errorsFor(RegisterSchema, {
			email: 'ash@pokemon.com',
			password: 'pikachu1',
			confirm_password: 'pikachu2'
		});

		expect(errors).toEqual({ confirm_password: 'The passwords did not match' });
	});

	it('rejects trainer names that are empty or too long', () => {
		expect(errorsFor(CreateTrainerSchema, { name: '' })).toEqual({ name: 'Name is required' });
		expect(errorsFor(CreateTrainerSchema, { name: 'a'.repeat(17) })).toEqual({
			name: 'Name must be at most 16 characters'
		});
	});
});
