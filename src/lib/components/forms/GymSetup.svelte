<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button, TextField } from '@chrisjobando/obando-ui/svelte';
	import { TEAM_SIZE } from '#lib/constants.ts';
	import { speciesNames } from '#lib/series/catalog.ts';
	import { pixelmonGyms, scoutingForms } from '#lib/series/scouting.ts';
	import { gymTypes } from '#lib/typeChart.ts';
	import { TypeBadges } from '../pokemon/index.ts';

	interface Props {
		revision: number;
		first: boolean;
		errors?: Partial<Record<'label' | 'specialties' | 'leader' | 'cap' | 'opponents', string>>;
	}
	const { revision, first, errors }: Props = $props();
	const choices = [...speciesNames, ...scoutingForms.map((entry) => entry.name)];
	let label = $state('');
	let specialties = $state<string[]>([]);
	let leader = $state('');
	let team = $state<string[]>(Array(TEAM_SIZE).fill(''));
	let open = $state(false);
	let starting = $state(false);
	const preset = $derived(specialties.length === 1 ? pixelmonGyms.get(specialties[0]) : undefined);
	const count = $derived(team.filter((name) => name.trim()).length);
	const presetLoaded = $derived(
		preset && leader === preset.leader && team.every((name, i) => name === (preset.team[i] ?? ''))
	);

	function suggestedName(types: string[]) {
		return types.length ? `${types.join(' / ')} Gym` : '';
	}

	function changeType(value: string, checked: boolean) {
		const next = gymTypes.filter((type) => (type === value ? checked : specialties.includes(type)));
		if (!label.trim() || label === suggestedName(specialties)) label = suggestedName(next);
		if (presetLoaded) {
			leader = '';
			team = Array(TEAM_SIZE).fill('');
		}
		specialties = next;
	}

	function loadPreset() {
		if (!preset) return;
		leader = preset.leader;
		team = Array.from({ length: TEAM_SIZE }, (_, i) => preset.team[i] ?? '');
		open = true;
	}
</script>

<form
	method="POST"
	action="?/start"
	class="ob-stack"
	use:enhance={({ cancel }) => {
		if (starting) return cancel();
		starting = true;
		return async ({ update }) => {
			try {
				await update({ reset: false });
			} finally {
				starting = false;
			}
		};
	}}
>
	<input type="hidden" name="revision" value={revision} />
	<h2>{first ? 'First gym' : 'Next gym'}</h2>
	<fieldset class="min-w-0">
		<legend class="font-semibold">
			Gym specialties <span class="font-normal text-muted">· Choose up to two</span>
		</legend>
		<div class="my-2 flex flex-wrap gap-2 text-sm">
			{#each gymTypes as type (type)}
				{@const selected = specialties.includes(type)}
				<label
					class="relative rounded-md has-checked:ring-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus has-enabled:hover:underline has-disabled:opacity-50"
				>
					<input
						class="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
						type="checkbox"
						name="specialties"
						value={type}
						checked={selected}
						disabled={!selected && specialties.length === 2}
						onchange={(event) => changeType(type, event.currentTarget.checked)}
					/>
					<TypeBadges types={[type]} />
				</label>
			{/each}
		</div>
		{#if errors?.specialties}<p class="ob-error" role="alert">{errors.specialties}</p>{/if}
		<p class="text-sm text-muted">
			Specialties describe the opponent. All undrafted species stay available.
		</p>
	</fieldset>
	<TextField
		name="label"
		label="Gym name"
		placeholder="Pewter Gym"
		error={errors?.label}
		bind:value={label}
		required
		maxlength={64}
	/>
	{#if preset}
		<Button type="button" variant="secondary" onclick={loadPreset} disabled={presetLoaded}>
			{presetLoaded ? 'Pixelmon preset loaded' : 'Load Pixelmon preset'} · {preset.leader}
		</Button>
	{/if}
	<div class="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
		<TextField
			name="leader"
			label="Gym leader"
			placeholder="Optional"
			bind:value={leader}
			maxlength={64}
			error={errors?.leader}
		/>
		<div class="ob-field">
			<label for="gym-cap">Level cap</label>
			<input
				class="ob-control"
				id="gym-cap"
				name="cap"
				type="number"
				min="1"
				max="100"
				step="1"
				placeholder="Optional"
			/>
			{#if errors?.cap}<small class="ob-error" role="alert">Use 1–100.</small>{/if}
		</div>
	</div>
	<details bind:open class="border-y border-line/30">
		<summary class="cursor-pointer py-3 font-semibold">Leader’s team · {count}/{TEAM_SIZE}</summary>
		<div class="grid gap-3 pb-4 @min-[40rem]/app:grid-cols-2">
			{#each team.keys() as i (i)}
				<TextField
					name="opponent"
					label={`Opponent ${i + 1}`}
					placeholder="Species name"
					list="gym-opponents"
					autocomplete="off"
					maxlength={64}
					bind:value={team[i]}
				/>
			{/each}
		</div>
		{#if open}
			<datalist id="gym-opponents">
				{#each choices as name (name)}<option value={name}></option>{/each}
			</datalist>
		{/if}
	</details>
	{#if errors?.opponents}<p class="ob-error" role="alert">{errors.opponents}</p>{/if}
	<p class="text-sm text-muted">
		{first
			? 'Starting locks the roster and closes invitations.'
			: 'Teams reset and earlier picks stay taken.'}
		The order is shuffled for six snake rounds.
	</p>
	<Button type="submit" busy={starting}>{starting ? 'Starting…' : 'Start gym'}</Button>
</form>
