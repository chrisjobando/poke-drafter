<script lang="ts">
	import { Link } from '@chrisjobando/obando-ui/svelte';
	import { resolve } from '$app/paths';
</script>

<svelte:head>
	<title>Terms of use | PokeDrafter</title>
	<meta
		name="description"
		content="PokeDrafter lets friends run private Pokemon drafts, build teams and track gym results."
	/>
</svelte:head>

<article class="mx-auto grid w-full max-w-3xl gap-8">
	<header class="grid gap-3">
		<p class="text-sm text-muted">Last updated: December 20, 2026</p>
		<h1 class="text-3xl @min-[40rem]/app:text-4xl">Terms of use</h1>
		<p>PokeDrafter lets friends run private Pokemon drafts, build teams and track gym results.</p>
	</header>

	<p>
		Use the app only with accounts you own or are authorized to use. Do not attempt to access
		another person's private data, bypass access controls or disrupt the service.
	</p>
	<p>
		You are responsible for the content you submit and for sharing it only with people you intend to
		have access.
	</p>
	<p>
		Google and Discord sign-in are optional ways to authenticate. Each provider operates under its
		own terms. See the <Link href={resolve('/privacy')}>Privacy policy</Link> for information about data
		handled by this app.
	</p>
	<p>
		For support or privacy questions, email
		<Link href="mailto:obando-app-support@googlegroups.com">
			obando-app-support@googlegroups.com
		</Link>. Do not send passwords, recovery codes or authentication tokens.
	</p>
</article>
