<script lang="ts">
	import { Button } from '@chrisjobando/obando-ui/svelte';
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
	<details class="draft-disclosure min-w-0 self-center">
		<summary>Customize portrait</summary>
		<div class="grid min-w-0 gap-4">
			{#each shapes as [key, label] (key)}
				<fieldset class="min-w-0">
					<legend class="mb-1 font-semibold">{label}</legend>
					<div class="flex flex-wrap gap-1">
						{#each PortraitSchema.shape[key].options as option (option)}
							<label class="cursor-pointer">
								<input
									class="peer sr-only"
									type="radio"
									name={key}
									value={option}
									checked={portrait[key] === option}
									onchange={() => (portrait = { ...portrait, [key]: option })}
								/>
								<span
									class="flex min-h-11 items-center rounded-lg border border-line/40 px-2 py-2 text-sm peer-checked:border-focus peer-checked:bg-accent/10 peer-checked:text-focus peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus"
								>
									{option}
								</span>
							</label>
						{/each}
					</div>
				</fieldset>
			{/each}
			{#each palettes as [key, label] (key)}
				<fieldset class="min-w-0">
					<legend class="font-semibold">
						{label} <span class="ml-1 text-sm font-normal text-muted">{portrait[key]}</span>
					</legend>
					<div class="flex flex-wrap">
						{#each Object.entries(portraitColors[key]) as [option, shades] (option)}
							<label class="cursor-pointer p-1.5" title={option}>
								<input
									class="peer sr-only"
									type="radio"
									name={key}
									value={option}
									aria-label={option}
									checked={portrait[key] === option}
									onchange={() => (portrait = { ...portrait, [key]: option })}
								/>
								<span
									class="block size-8 rounded-lg border border-ink/20 peer-checked:ring-2 peer-checked:ring-ink peer-checked:ring-offset-2 peer-checked:ring-offset-surface peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-focus"
									style:background={shades[2]}
								></span>
							</label>
						{/each}
					</div>
				</fieldset>
			{/each}
		</div>
	</details>
</fieldset>
