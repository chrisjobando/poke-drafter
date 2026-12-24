<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { flushSync, onDestroy, tick, untrack } from 'svelte';
	import { Accordion, Button, Checkbox, TextField } from '@chrisjobando/obando-ui/svelte';
	import { TEAM_SIZE } from '#lib/constants.ts';
	import { speciesNames } from '#lib/series/catalog.ts';
	import { pixelmonGyms, scoutingForms, type Scouting } from '#lib/series/scouting.ts';
	import { gymTypes } from '#lib/typeChart.ts';
	import { TypeBadges } from '../pokemon/index.ts';
	import { unconfirmed } from './unconfirmed.ts';

	interface Props {
		revision: number;
		seriesId: string;
		preview?: Scouting & { label: string };
		canStart: boolean;
		first: boolean;
		errors?: Partial<Record<'label' | 'specialties' | 'leader' | 'cap' | 'opponents', string>>;
	}
	const { revision, seriesId, preview, canStart, first, errors }: Props = $props();
	const choices = [...speciesNames, ...scoutingForms.map((entry) => entry.name)];
	// Roster and preview refreshes must not replace the host's in-progress edits.
	const initial = untrack(() => preview);
	let label = $state(initial?.label ?? '');
	let specialties = $state(initial?.types ?? []);
	let leader = $state(initial?.leader ?? '');
	let team = $state(Array.from({ length: TEAM_SIZE }, (_, i) => initial?.team[i]?.name ?? ''));
	let open = $derived(
		errors?.leader || errors?.cap || errors?.opponents ? 'leader-details' : undefined
	);
	let starting = $state(false);
	let shareButton: HTMLButtonElement;
	let timer: ReturnType<typeof setTimeout>;
	let saving = $state(false);
	let changed = $state(false);
	let problem = $state('');

	function scheduleShare() {
		changed = true;
		problem = '';
		clearTimeout(timer);
		timer = setTimeout(() => {
			if (!saving && !starting) shareButton.form?.requestSubmit(shareButton);
		}, 500);
	}
	onDestroy(() => clearTimeout(timer));

	const submit: SubmitFunction<{ revision: number }, { message: string }> = ({
		submitter,
		formElement,
		cancel
	}) => {
		if (starting || saving) return cancel();
		clearTimeout(timer);
		if (submitter !== shareButton) {
			if (!canStart) return cancel();
			starting = true;
			return async ({ result, update }) => {
				try {
					if (result.type === 'error') {
						changed = false;
						await unconfirmed(
							'Could not confirm the gym started. Refresh the series before trying again.'
						);
						return;
					}
					await update({ reset: false });
					if (result.status === 400) {
						if (errors?.leader || errors?.cap || errors?.opponents) open = 'leader-details';
						await tick();
						formElement
							.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')
							?.focus();
					}
					if (result.status === 409) await invalidate(`series:${seriesId}`);
				} finally {
					starting = false;
					if (result.type === 'failure' && changed && shareButton?.isConnected) scheduleShare();
				}
			};
		}
		saving = true;
		changed = false;
		problem = '';
		return async ({ result, update }) => {
			try {
				if (result.type === 'redirect') return await update();
				if (result.type === 'success') {
					if (result.data && revision < result.data.revision)
						await invalidate(`series:${seriesId}`);
				} else {
					problem =
						(result.type === 'failure' && result.data?.message) || 'Could not share gym settings.';
					if (result.status === 400) open = 'leader-details';
					if (result.status === 409) await invalidate(`series:${seriesId}`);
				}
			} finally {
				saving = false;
				if (changed && shareButton?.isConnected) scheduleShare();
			}
		};
	};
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
		open = 'leader-details';
		scheduleShare();
	}
</script>

<form method="POST" action="?/start" class="ob-stack" oninput={scheduleShare} use:enhance={submit}>
	<input type="hidden" name="revision" value={revision} />
	<div class="ob-cluster justify-between">
		<h2>{first ? 'First gym' : 'Next gym'}</h2>
		<span class="text-sm text-muted" role="status">
			{problem
				? 'Preview not updated'
				: saving || changed
					? 'Sharing…'
					: 'Settings shared with trainers'}
		</span>
	</div>
	<fieldset class="min-w-0">
		<legend class="font-semibold">
			Gym specialties <span class="font-normal text-muted">· Choose up to two</span>
		</legend>
		<div class="my-2 flex flex-wrap gap-2 text-sm">
			{#each gymTypes as type (type)}
				{@const selected = specialties.includes(type)}
				<Checkbox
					label={type}
					name="specialties"
					value={type}
					checked={selected}
					disabled={!selected && specialties.length === 2}
					onchange={(event) => changeType(type, event.currentTarget.checked)}
				>
					{#snippet content()}<TypeBadges types={[type]} />{/snippet}
				</Checkbox>
			{/each}
		</div>
		{#if errors?.specialties}
			<p class="ob-error" role="alert" tabindex="-1">{errors.specialties}</p>
		{/if}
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
	{#snippet leaderDetails()}
		<div oninvalidcapture={() => flushSync(() => (open = 'leader-details'))}>
			<div class="mb-3 grid gap-3 @min-[20rem]/app:grid-cols-[minmax(0,1fr)_7rem]">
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
						value={initial?.levelCap ?? ''}
						type="number"
						min="1"
						max="100"
						step="1"
						placeholder="Optional"
						aria-invalid={errors?.cap ? true : undefined}
						aria-describedby={errors?.cap ? 'gym-cap-error' : undefined}
					/>
					{#if errors?.cap}
						<small id="gym-cap-error" class="ob-error" role="alert">Use 1–100.</small>
					{/if}
				</div>
			</div>
			{#if errors?.opponents}
				<p class="ob-error mb-3" role="alert" tabindex="-1">{errors.opponents}</p>
			{/if}
			<div class="grid gap-3 @min-[40rem]/app:grid-cols-2">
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
			{#if open === 'leader-details'}
				<datalist id="gym-opponents">
					{#each choices as name (name)}<option value={name}></option>{/each}
				</datalist>
			{/if}
		</div>
	{/snippet}
	<Accordion
		items={[
			{
				id: 'leader-details',
				label: `Leader details · ${count}/${TEAM_SIZE} opponents`,
				content: leaderDetails
			}
		]}
		bind:open
	/>
	<p class="text-sm text-muted">
		{first
			? 'Starting locks the roster and closes invitations.'
			: 'Teams reset and earlier picks stay taken.'}
		The order is shuffled for six snake rounds.
	</p>
	<Button type="submit" disabled={!canStart || saving} busy={starting}>
		{starting ? 'Starting…' : 'Start gym'}
	</Button>
	{#if problem}<p class="ob-error" role="alert">{problem}</p>{/if}
	<button
		bind:this={shareButton}
		type="submit"
		formaction="?/share"
		formnovalidate
		hidden={!problem}
		class="cursor-pointer text-focus underline"
	>
		Retry sharing
	</button>
</form>
