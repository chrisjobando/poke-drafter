import { z } from 'zod';

export const PortraitSchema = z.strictObject({
	style: z.enum(['Neutral', 'Masculine', 'Feminine']),
	cut: z.enum(['Swept', 'Curls', 'Long', 'Braids']),
	skin: z.enum(['Porcelain', 'Honey', 'Bronze', 'Umber', 'Espresso']),
	hair: z.enum(['Ink', 'Chestnut', 'Auburn', 'Blond', 'Silver', 'Indigo', 'Rose']),
	outfit: z.enum(['Scarlet', 'Amber', 'Pine', 'Cobalt', 'Violet', 'Teal', 'Graphite'])
});

export type Portrait = z.infer<typeof PortraitSchema>;

export const defaultPortrait: Portrait = {
	style: 'Neutral',
	cut: 'Swept',
	skin: 'Honey',
	hair: 'Chestnut',
	outfit: 'Scarlet'
};
