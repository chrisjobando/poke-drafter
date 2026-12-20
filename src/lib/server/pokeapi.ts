import { MainClient } from 'pokenode-ts';
import type { ChainLink, EvolutionDetail } from 'pokenode-ts';

import { getWeaknesses } from '#lib/typeChart.ts';
import { capitalizeFirstLetter, toPokeApiSlug } from '#lib/utils.ts';
import type { EvolutionStage, IPokemonDetails } from '#lib/db/schema/DatabaseTypes.ts';

// Module scope so warm server instances reuse pokenode-ts's response cache
const api = new MainClient();

function label(slug: string) {
	return slug.split('-').map(capitalizeFirstLetter).join(' ');
}

function evolutionRequirement(detail: EvolutionDetail) {
	const parts: string[] = [];
	const trigger = detail.trigger?.name;
	if (detail.min_level != null) parts.push(`Lv. ${detail.min_level}`);
	if (trigger === 'level-up') {
		if (detail.min_level == null) parts.push('Level up');
	} else if (trigger === 'use-item') {
		if (!detail.item) parts.push('Use an item');
	} else if (trigger && trigger !== 'unclassified') {
		parts.push(label(trigger));
	}
	if (detail.item) parts.push(`Use ${label(detail.item.name)}`);
	if (detail.held_item) parts.push(`hold ${label(detail.held_item.name)}`);
	if (detail.trade_species) parts.push(`for ${label(detail.trade_species.name)}`);
	if (detail.known_move) parts.push(`know ${label(detail.known_move.name)}`);
	if (detail.known_move_type) parts.push(`know a ${label(detail.known_move_type.name)}-type move`);
	if (detail.used_move) {
		const count = detail.min_move_count;
		parts.push(`use ${label(detail.used_move.name)}${count ? ` ${count} times` : ''}`);
	}
	if (detail.min_happiness != null) parts.push(`friendship ${detail.min_happiness}+`);
	if (detail.min_affection != null) parts.push(`affection ${detail.min_affection}+`);
	if (detail.min_beauty != null) parts.push(`beauty ${detail.min_beauty}+`);
	if (detail.time_of_day) parts.push(detail.time_of_day.replaceAll('-', ' '));
	if (detail.gender === 1) parts.push('female');
	if (detail.gender === 2) parts.push('male');
	if (detail.relative_physical_stats != null) {
		const relation = detail.relative_physical_stats;
		parts.push(`Atk ${relation === 0 ? '=' : relation > 0 ? '>' : '<'} Def`);
	}
	if (detail.location) parts.push(label(detail.location.name));
	if (detail.region) parts.push(label(detail.region.name));
	if (detail.required_pokemon_form) parts.push(label(detail.required_pokemon_form.name));
	if (detail.party_species) parts.push(`${label(detail.party_species.name)} in party`);
	if (detail.party_type) parts.push(`${label(detail.party_type.name)} type in party`);
	if (detail.needs_overworld_rain) parts.push('rain');
	if (detail.near_special_rock) parts.push('near a special rock');
	if (detail.needs_multiplayer) parts.push('multiplayer');
	if (detail.turn_upside_down) parts.push('turn upside down');
	if (detail.min_steps) parts.push(`${detail.min_steps}+ steps`);
	if (detail.min_damage_taken) parts.push(`${detail.min_damage_taken}+ damage taken`);
	if (detail.allowed_natures?.length) parts.push('specific nature');
	if (detail.condition_expression) parts.push('special condition');
	return parts.join(' · ') || 'Special condition';
}

export function evolutionFamily(chain: ChainLink): EvolutionStage {
	const stage: EvolutionStage = {
		name: chain.species.name,
		next: chain.evolves_to.map(evolutionFamily)
	};
	if (chain.evolution_details?.length) {
		stage.requirements = [...new Set(chain.evolution_details.map(evolutionRequirement))];
	}
	return stage;
}

/** Looks a Pokémon up by species name; multi-form species (Deoxys, Urshifu) use their default form */
export async function getPokemonDetails(name: string): Promise<IPokemonDetails> {
	const species = await api.pokemon.getPokemonSpeciesByName(toPokeApiSlug(name));
	const variety = species.varieties.find((v) => v.is_default) ?? species.varieties[0];
	const evolutionChainId = Number(species.evolution_chain?.url.split('/').at(-2));

	const [pokemon, evolutionChain] = await Promise.all([
		api.pokemon.getPokemonByName(variety.pokemon.name),
		evolutionChainId ? api.evolution.getEvolutionChainById(evolutionChainId) : undefined
	]);

	const types = pokemon.types.map(({ type }) => type.name);

	return {
		abilities: pokemon.abilities?.map(({ ability, is_hidden }) => ({
			name: label(ability.name),
			hidden: is_hidden
		})),
		avatar_url: pokemon.sprites.front_default,
		evolutionFamily: evolutionChain ? evolutionFamily(evolutionChain.chain) : null,
		name: species.name,
		type: types.map(capitalizeFirstLetter),
		weakness: getWeaknesses(types).map(capitalizeFirstLetter)
	};
}
