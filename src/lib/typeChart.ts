// Damage multipliers by attacking type (Gen 6+); unlisted matchups are neutral
const TYPE_CHART: Record<string, { double: string[]; half: string[]; none: string[] }> = {
	normal: { double: [], half: ['rock', 'steel'], none: ['ghost'] },
	fire: {
		double: ['grass', 'ice', 'bug', 'steel'],
		half: ['fire', 'water', 'rock', 'dragon'],
		none: []
	},
	water: { double: ['fire', 'ground', 'rock'], half: ['water', 'grass', 'dragon'], none: [] },
	electric: {
		double: ['water', 'flying'],
		half: ['electric', 'grass', 'dragon'],
		none: ['ground']
	},
	grass: {
		double: ['water', 'ground', 'rock'],
		half: ['fire', 'grass', 'poison', 'flying', 'bug', 'dragon', 'steel'],
		none: []
	},
	ice: {
		double: ['grass', 'ground', 'flying', 'dragon'],
		half: ['fire', 'water', 'ice', 'steel'],
		none: []
	},
	fighting: {
		double: ['normal', 'ice', 'rock', 'dark', 'steel'],
		half: ['poison', 'flying', 'psychic', 'bug', 'fairy'],
		none: ['ghost']
	},
	poison: {
		double: ['grass', 'fairy'],
		half: ['poison', 'ground', 'rock', 'ghost'],
		none: ['steel']
	},
	ground: {
		double: ['fire', 'electric', 'poison', 'rock', 'steel'],
		half: ['grass', 'bug'],
		none: ['flying']
	},
	flying: { double: ['grass', 'fighting', 'bug'], half: ['electric', 'rock', 'steel'], none: [] },
	psychic: { double: ['fighting', 'poison'], half: ['psychic', 'steel'], none: ['dark'] },
	bug: {
		double: ['grass', 'psychic', 'dark'],
		half: ['fire', 'fighting', 'poison', 'flying', 'ghost', 'steel', 'fairy'],
		none: []
	},
	rock: {
		double: ['fire', 'ice', 'flying', 'bug'],
		half: ['fighting', 'ground', 'steel'],
		none: []
	},
	ghost: { double: ['psychic', 'ghost'], half: ['dark'], none: ['normal'] },
	dragon: { double: ['dragon'], half: ['steel'], none: ['fairy'] },
	dark: { double: ['psychic', 'ghost'], half: ['fighting', 'dark', 'fairy'], none: [] },
	steel: {
		double: ['ice', 'rock', 'fairy'],
		half: ['fire', 'water', 'electric', 'steel'],
		none: []
	},
	fairy: { double: ['fighting', 'dragon', 'dark'], half: ['fire', 'poison', 'steel'], none: [] }
};

export const gymTypes = Object.keys(TYPE_CHART).map(
	(name) => name[0].toUpperCase() + name.slice(1)
);

function multiplier(attackingType: string, defendingType: string) {
	const { double, half, none } = TYPE_CHART[attackingType];
	if (none.includes(defendingType)) return 0;
	if (double.includes(defendingType)) return 2;
	if (half.includes(defendingType)) return 0.5;
	return 1;
}

export function effectiveness(attack: string, defenders: string[]) {
	return defenders.reduce(
		(total, type) => total * multiplier(attack.toLowerCase(), type.toLowerCase()),
		1
	);
}

export function analyzeTeam(team: readonly { type: string[] }[]) {
	return gymTypes.map((type) => {
		const incoming = team.map((member) => effectiveness(type, member.type));
		const weak = incoming.filter((value) => value > 1).length;
		const resistant = incoming.filter((value) => value > 0 && value < 1).length;
		const immune = incoming.filter((value) => value === 0).length;
		const coverage = team.filter((member) =>
			member.type.some((attack) => effectiveness(attack, [type]) > 1)
		).length;
		return {
			type,
			weak,
			resistant,
			immune,
			coverage,
			exposed: weak > 0 && resistant + immune === 0
		};
	});
}

/** Attacking types that deal more than normal damage to a Pokémon with these (lowercase) types */
export function getWeaknesses(defendingTypes: string[]) {
	return Object.keys(TYPE_CHART).filter((attack) => effectiveness(attack, defendingTypes) > 1);
}
