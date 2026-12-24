<script lang="ts">
	import { Accordion, Button, RadioGroup } from '@chrisjobando/obando-ui/svelte';
	import { TrainerPortrait, portraitColors } from '#lib/components/pokemon/index.ts';
	import { defaultPortrait, PortraitSchema, type Portrait } from '#lib/db/schema/PortraitSchema.ts';

	interface Props {
		initial?: Portrait;
		disabled?: boolean;
	}

	const { initial = defaultPortrait, disabled = false }: Props = $props();
	const shapes = [
		['style', 'Face style'],
		['cut', 'Hairstyle']
	] as const;
	const palettes = [
		['skin', 'Skin tone'],
		['hair', 'Hair color'],
		['outfit', 'Hat & jacket']
	] as const;
	let portrait = $derived(initial);

	function pick<T>(options: readonly T[]) {
		return options[Math.floor(Math.random() * options.length)];
	}

	function randomize() {
		const { style, cut, skin, hair, outfit } = PortraitSchema.shape;
		portrait = {
			style: pick(style.options),
			cut: pick(cut.options),
			skin: pick(skin.options),
			hair: pick(hair.options),
			outfit: pick(outfit.options.filter((color) => color !== portrait.outfit))
		};
	}
</script>

<fieldset
	class="grid min-w-0 items-start gap-4 @min-[38rem]/app:grid-cols-[auto_1fr] @min-[38rem]/app:gap-6"
	{disabled}
>
	<legend class="sr-only">Trainer portrait</legend>
	<div class="flex flex-wrap items-center justify-center gap-3 @min-[38rem]/app:flex-col">
		<TrainerPortrait {portrait} size={128} />
		<Button type="button" variant="secondary" onclick={randomize}>Randomize</Button>
		<span class="sr-only" aria-live="polite">
			{portrait.style} face, {portrait.cut}
			{portrait.hair} hair, {portrait.skin} skin, {portrait.outfit} hat and jacket
		</span>
	</div>
	{#snippet customizePortrait()}
		<div class="grid min-w-0 gap-4">
			{#each shapes as [key, label] (key)}
				<RadioGroup
					class="min-w-0 text-sm"
					{label}
					name={key}
					options={PortraitSchema.shape[key].options.map((option) => ({
						value: option,
						label: option
					}))}
					bind:value={
						() => portrait[key],
						(value) => {
							portrait = { ...portrait, [key]: PortraitSchema.shape[key].parse(value) };
						}
					}
				/>
			{/each}
			{#each palettes as [key, label] (key)}
				{@const colors = Object.entries(portraitColors[key])}
				{#snippet swatch(index: number)}
					<span class="inline-flex items-center gap-1.5">
						<svg aria-hidden="true" class="size-6 shrink-0" viewBox="0 0 24 24">
							<circle cx="12" cy="12" r="10" fill={colors[index][1][2]} stroke="currentColor" />
						</svg>
						<span>{colors[index][0]}</span>
					</span>
				{/snippet}
				{#snippet first()}{@render swatch(0)}{/snippet}
				{#snippet second()}{@render swatch(1)}{/snippet}
				{#snippet third()}{@render swatch(2)}{/snippet}
				{#snippet fourth()}{@render swatch(3)}{/snippet}
				{#snippet fifth()}{@render swatch(4)}{/snippet}
				{#snippet sixth()}{@render swatch(5)}{/snippet}
				{#snippet seventh()}{@render swatch(6)}{/snippet}
				{@const faces = [first, second, third, fourth, fifth, sixth, seventh]}
				<RadioGroup
					class="min-w-0 text-sm"
					{label}
					name={key}
					options={colors.map(([option], index) => ({
						value: option,
						label: option,
						content: faces[index]
					}))}
					bind:value={
						() => portrait[key],
						(value) => {
							portrait = { ...portrait, [key]: PortraitSchema.shape[key].parse(value) };
						}
					}
				/>
			{/each}
		</div>
	{/snippet}
	<div class="min-w-0 self-center">
		<Accordion
			items={[
				{ id: 'customize-portrait', label: 'Customize portrait', content: customizePortrait }
			]}
		/>
	</div>
</fieldset>
