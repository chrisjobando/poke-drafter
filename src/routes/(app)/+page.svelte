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

<div class="grid w-full gap-10 @min-[52rem]/app:gap-14">
	<header
		class="grid gap-8 @min-[52rem]/app:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] @min-[52rem]/app:items-center @min-[52rem]/app:gap-12"
	>
		<div class="grid min-w-0 justify-items-start gap-5">
			<p class="text-sm font-semibold text-accent">Private series · Invite only</p>
			<h1 class="max-w-xl text-4xl text-balance @min-[40rem]/app:text-5xl">
				Draft Pokemon with your friends.
			</h1>
			<p class="max-w-xl text-lg text-ink">
				Build a new team of six for each gym. Once a Pokemon is picked, nobody in your series can
				draft that species again.
			</p>
			<nav class="flex w-full flex-wrap gap-3 @min-[26rem]/app:w-auto" aria-label="Get started">
				<a
					class="ob-button w-full no-underline @min-[26rem]/app:w-auto"
					href={resolve('/(auth)/auth/signup')}
				>
					Create an account
				</a>
				<a
					class="ob-button w-full no-underline @min-[26rem]/app:w-auto"
					data-variant="secondary"
					href={resolve('/(auth)/auth/signin')}
				>
					Sign in
				</a>
			</nav>
			<p class="text-sm text-muted">Use Google, Discord or email and password.</p>
		</div>
		<div
			class="summit min-h-36 border border-line @min-[40rem]/app:min-h-52 @min-[52rem]/app:min-h-96"
			aria-hidden="true"
		></div>
	</header>

	<section class="grid gap-6 border-t border-line pt-8" aria-labelledby="how-to-play">
		<h2 id="how-to-play">From the first pick to the next gym</h2>
		<ol
			class="grid list-decimal gap-6 pl-6 marker:font-semibold marker:text-accent @min-[48rem]/app:grid-cols-3 @min-[48rem]/app:gap-10"
		>
			<li class="space-y-2 pl-1">
				<h3 class="text-lg font-semibold">Bring your group</h3>
				<p class="text-muted">
					Create your trainer, start a private series and share an invitation with friends.
				</p>
			</li>
			<li class="space-y-2 pl-1">
				<h3 class="text-lg font-semibold">Take turns drafting</h3>
				<p class="text-muted">
					Follow the live board, compare Pokemon and build your team over six rounds. The draft uses
					snake order: the order reverses each round.
				</p>
			</li>
			<li class="space-y-2 pl-1">
				<h3 class="text-lg font-semibold">Keep the series going</h3>
				<p class="text-muted">
					Play your battles outside the app. Your host can record gym results, track standings and
					start the next draft with earlier picks still off the board.
				</p>
			</li>
		</ol>
	</section>

	<section
		class="grid gap-2 border-t border-line pt-6 @min-[48rem]/app:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] @min-[48rem]/app:gap-10"
		aria-labelledby="invitation"
	>
		<h2 id="invitation" class="text-lg">Have an invitation?</h2>
		<p class="max-w-2xl text-muted">
			Open your host's link to sign in and review the series before choosing to join. Series are
			private and invite only, so use that link to find your group.
		</p>
	</section>
</div>
