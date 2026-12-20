<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Button, TextField } from '@chrisjobando/obando-ui/svelte';
	import { ThemePicker } from '#lib/components/index.ts';
	import { createAuthSubmission } from '#lib/components/forms/authSubmission.svelte.ts';
	import { FormMessage } from '#lib/components/forms/index.ts';
	import { TrainerPortrait, portraitColors } from '#lib/components/pokemon/index.ts';
	import { PortraitSchema } from '#lib/db/schema/PortraitSchema.ts';
	import type { PageProps } from './$types';

	const { data, form }: PageProps = $props();
	const submission = createAuthSubmission({ reset: false });
	const shapes = [
		['style', 'Face style'],
		['cut', 'Hairstyle']
	] as const;
	const palettes = [
		['skin', 'Skin tone'],
		['hair', 'Hair color'],
		['outfit', 'Hat & jacket']
	] as const;
	let portrait = $derived(form?.portrait ?? data.portrait);
</script>

<svelte:head><title>Account | PokeDrafter</title></svelte:head>

<div class="mx-auto grid w-full max-w-2xl gap-5">
	<a class="justify-self-start text-sm" href={resolve('/(app)/series')}>← My series</a>
	<div class="board-banner grid justify-items-start gap-2 rounded-2xl border border-line p-6">
		<h1 class="ob-title">Account</h1>
		<p class="draft-status rounded-md pr-2 font-semibold">{data.name}</p>
	</div>
	<form class="ob-surface ob-stack" method="POST" use:enhance={submission.submit}>
		<h2>Trainer profile</h2>
		<TextField
			label="Trainer name"
			id="name"
			name="name"
			autocomplete="nickname"
			required
			maxlength={16}
			value={form?.name ?? data.name}
			hint="Up to 16 characters. Existing series keep the name you joined with."
			error={form && !form.success ? form.errors?.name : undefined}
		/>
		<div
			class="grid items-start gap-4 @min-[38rem]/app:grid-cols-[auto_1fr] @min-[38rem]/app:gap-6"
		>
			<div class="justify-self-center @min-[38rem]/app:pt-6">
				<TrainerPortrait {portrait} size={128} />
			</div>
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
		</div>
		{#if !submission.pending}<FormMessage form={submission.failure ?? form} />{/if}
		<Button type="submit" busy={submission.pending}>
			{submission.pending ? 'Saving…' : 'Save profile'}
		</Button>
	</form>
	<section class="ob-surface ob-stack">
		<h2>Appearance</h2>
		<ThemePicker />
		<p class="text-sm text-muted">
			Applies immediately in this browser. System follows your device.
		</p>
	</section>
	<section class="ob-surface ob-stack">
		<h2>Sign-in details</h2>
		{#if data.email}<p class="text-muted">{data.email}</p>{/if}
		<a class="justify-self-start" href={resolve('/(auth)/auth/reset-password')}>Change password</a>
	</section>
</div>
