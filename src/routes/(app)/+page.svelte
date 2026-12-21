<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<svelte:head>
	<title>Private Pokemon drafts | PokeDrafter</title>
	<meta
		name="description"
		content="Run private Pokemon drafts with friends. Build a team of six for each gym, follow the live draft and track your group's results."
	/>
</svelte:head>

<div class="mx-auto grid w-full max-w-3xl gap-10">
	<header class="grid justify-items-start gap-5">
		<p class="text-sm font-semibold text-muted">Private series · Invite only</p>
		<h1 class="text-3xl @min-[40rem]/app:text-5xl">Draft Pokemon with your friends.</h1>
		<p class="max-w-2xl text-lg">
			Build a new team of six for each gym. Once a Pokemon is picked, nobody in your series can
			draft that species again.
		</p>
		<nav class="flex flex-wrap gap-3" aria-label="Get started">
			<a class="ob-button no-underline" href={resolve('/(auth)/auth/signup')}>Create an account</a>
			<a
				class="ob-button no-underline"
				data-variant="secondary"
				href={resolve('/(auth)/auth/signin')}
			>
				Sign in
			</a>
		</nav>
		<p class="text-sm text-muted">Use Google, Discord or email and password.</p>
	</header>

	<section class="grid gap-5" aria-labelledby="how-to-play">
		<h2 id="how-to-play">From the first pick to the next gym</h2>
		<ol class="grid list-decimal gap-5 pl-6">
			<li class="pl-1">
				<h3 class="font-semibold">Bring your group</h3>
				<p>Create your trainer, start a private series and share an invitation with friends.</p>
			</li>
			<li class="pl-1">
				<h3 class="font-semibold">Take turns drafting</h3>
				<p>
					Follow the live board, compare Pokemon and build your team over six rounds. The draft
					order reverses each round.
				</p>
			</li>
			<li class="pl-1">
				<h3 class="font-semibold">Keep the series going</h3>
				<p>
					Play your battles outside the app. Your host can record gym results, track standings and
					start the next draft with earlier picks still off the board.
				</p>
			</li>
		</ol>
	</section>

	<p class="border-t border-line pt-5 text-sm text-muted">
		Have an invitation? Open your host's link to sign in and review the series before choosing to
		join.
	</p>
</div>
