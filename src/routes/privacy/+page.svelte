<script lang="ts">
	import { Link } from '@chrisjobando/obando-ui/svelte';
</script>

<svelte:head>
	<title>Privacy policy | PokeDrafter</title>
	<meta
		name="description"
		content="How PokeDrafter uses account information, private series data and browser storage."
	/>
</svelte:head>

<article class="mx-auto grid w-full max-w-3xl gap-8">
	<header class="grid gap-3">
		<p class="text-sm text-muted">Last updated: December 27, 2026</p>
		<h1 class="text-3xl @min-[40rem]/app:text-4xl">Privacy policy</h1>
		<p>
			PokeDrafter lets friends run private Pokemon drafts, build teams and track gym results. This
			page explains what information the app uses to provide those features.
		</p>
	</header>

	<section class="grid gap-3" aria-labelledby="account-data">
		<h2 id="account-data">Account and sign-in information</h2>
		<p>
			PokeDrafter uses Supabase to manage accounts and authentication. This includes your email
			address, account identifier, connected sign-in methods and authentication records. If you
			choose email and password, Supabase manages your password credentials.
		</p>
		<p>
			If you choose Google or Discord, that provider shares the account identifier, email address
			and basic profile information permitted by the sign-in consent, such as a name or profile
			image. Supabase stores the connected identity. PokeDrafter uses it to sign you in and, when
			you connect a method in settings, associate it with your existing account.
		</p>
		<p>
			The app does not request access to your Google inbox or contacts, or your Discord messages or
			servers. Your in-app trainer name and portrait are the ones you choose in PokeDrafter.
		</p>
	</section>

	<section class="grid gap-3" aria-labelledby="series-data">
		<h2 id="series-data">Trainer profiles and private series</h2>
		<p>
			The app stores your trainer name and portrait, series membership, series and gym settings,
			draft order, Pokemon picks and recorded results. It uses this information to run drafts,
			synchronize your group and display teams, badges and standings.
		</p>
		<p>
			Other members of your series can see the trainer profiles and series activity needed to play
			together. Your sign-in email is not displayed in series rosters or standings. Treat invitation
			links as private: someone with a valid link can review the invitation and choose to join.
		</p>
	</section>

	<section class="grid gap-3" aria-labelledby="browser-storage">
		<h2 id="browser-storage">Cookies, browser storage and alerts</h2>
		<p>
			Authentication cookies keep you signed in. Social sign-in also uses temporary browser state to
			complete the callback and retain an invitation or account-linking request.
		</p>
		<p>
			Theme preferences, favorites and shortlists are saved in this browser. Turn-sound and
			turn-alert preferences are saved for the browser session. Browser notifications require your
			permission and can be disabled in the app or your browser settings.
		</p>
		<p>
			Clearing browser storage removes these local preferences and may sign you out. It does not
			delete your hosted account, trainer or series records.
		</p>
	</section>

	<section class="grid gap-3" aria-labelledby="error-reporting">
		<h2 id="error-reporting">Optional error reporting</h2>
		<p>
			When enabled in production, PokeDrafter uses Sentry to help identify app failures. Reports
			contain only a generated event identifier and timestamp, a generic error category and message,
			framework route templates and the runtime and source of the report.
		</p>
		<p>
			Reports do not include raw errors, stack traces or error causes, user data, email addresses,
			tokens, invitation values, actual URLs or query strings, or form contents. This reporting does
			not use automatic instrumentation, session replay, usage tracking, breadcrumbs or source-code
			uploads.
		</p>
		<p>
			The network connection still exposes the sender's IP address to Sentry. The dedicated Sentry
			project has IP address removal and default data scrubbing enabled, plus an advanced rule that
			removes all derived user.geo fields. Synthetic client and server events from a local
			production build reached hosted Sentry; the stored events had null personal and IP fields,
			empty geolocation data and no raw exception messages or stack traces.
		</p>
		<p>
			The production reporting configuration (PUBLIC_SENTRY_DSN) is saved in Vercel, but no
			deployment has occurred to activate it. The currently deployed production app is not yet
			reporting to Sentry. Alert email delivery was confirmed during the local production-build
			rehearsal.
		</p>
	</section>

	<section class="grid gap-3" aria-labelledby="service-providers">
		<h2 id="service-providers">Services that process information</h2>
		<p>
			Supabase provides authentication, account emails, database storage and realtime updates.
			Vercel hosts the app. These services also process technical information needed to serve,
			operate and protect the app, which can include IP addresses and request logs. Google or
			Discord processes your sign-in when you choose that provider.
		</p>
		<p>
			Supabase sends account-confirmation and password-reset emails through Resend. Resend processes
			the recipient email address, message contents and delivery information to deliver those
			account emails.
		</p>
		<p>
			Their policies explain their own data practices:
			<Link href="https://supabase.com/privacy">Supabase</Link>,
			<Link href="https://resend.com/legal/privacy-policy">Resend</Link>,
			<Link href="https://sentry.io/privacy/">Sentry</Link>,
			<Link href="https://vercel.com/legal/privacy-policy">Vercel</Link>,
			<Link href="https://policies.google.com/privacy">Google</Link> and
			<Link href="https://discord.com/privacy">Discord</Link>.
		</p>
		<p>
			PokeDrafter does not sell account information or use Google or Discord account data for
			advertising or training AI models.
		</p>
	</section>

	<section class="grid gap-3" aria-labelledby="retention">
		<h2 id="retention">Keeping and removing information</h2>
		<p>
			The app keeps account and series records so you can return to ongoing drafts and earlier
			results. It does not automatically delete them after a period of inactivity. Series history
			can retain the trainer name used when you joined, even if you later change your profile.
		</p>
		<p>
			Removing PokeDrafter's access in Google or Discord does not delete your PokeDrafter account or
			shared series history. The app does not currently provide self-service account deletion or an
			in-app privacy-request form.
		</p>
		<p>
			Privacy and account-data questions can be sent to
			<Link href="mailto:obando-app-support@googlegroups.com">
				obando-app-support@googlegroups.com
			</Link>. Do not send passwords, recovery codes or authentication tokens. Contacting support
			does not automatically delete your account or shared content.
		</p>
	</section>
</article>
