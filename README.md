# PokeDrafter

[Open PokeDrafter](https://pokedrafter.chrisobando.dev/) · [Changelog](CHANGELOG.md) · [Local setup](#setup)

Draft a new team of six for each gym with friends. Once someone picks a species, nobody in
the series can pick it again. If you take Pikachu now, Raichu is still available, but Pikachu
is off the board for every gym that follows.

## Start a private series

1. Sign in, create your trainer and choose **Create series** in **My series**. Share the invite
   with your group. You play alongside your guests.
2. Once everyone joins, name the gym and choose **Start gym**. The roster locks when the first
   gym starts. Each gym shuffles the order, then reverses it every round.
3. On your turn, preview a Pokémon and choose **Draft**. After six rounds, play your battles
   outside the app. The host can record wins and losses, then start another gym or end the series.

The live board shows whose turn it is, recent picks and each team’s coverage. Open **My shortlist**
to rank favorites or **Team analysis** to find weaknesses before your next pick.

Team slots, recent picks and gym recaps show Pokémon sprites from PokéAPI's public GitHub artwork.
Unavailable images fall back to letters without blocking a pick. During a capture, the destination
stays numbered through the landing sparkle; pick data updates immediately. Skipping the animation
or using reduced motion reveals the sprite immediately.

![A draft in round five with Kartana selected and four picks on each trainer’s team](docs/screenshots/draft-board.png)

In **Browse**, choose **Compare** on two cards to see how they match up. In this example,
Kartana has more Attack and Speed, while Magnezone has more Special Attack and Special Defense.

![Comparison of Kartana and Magnezone with types, availability, base stats and gym matchup](docs/screenshots/compare.png)

See the [private series rules](#private-series) and [Pokédex guide](#pokédex) for scouting,
turn alerts, host controls and standings.

## Stack

- [SvelteKit 3](https://svelte.dev/docs/kit) with Svelte 5 runes, Vite 8, TypeScript 6
- [Obando UI](https://github.com/chrisjobando/obando-ui) for Svelte controls, themes and typography;
  Tailwind CSS 4 (`@tailwindcss/vite`) for layout
- [Supabase](https://supabase.com) for auth, Postgres (with row level security) and realtime
- [PokeAPI](https://pokeapi.co) via `pokenode-ts`; forms validated with `zod`
- Vitest, ESLint and Prettier; deployed to Vercel with `@sveltejs/adapter-vercel`

## Setup

Requires Node.js 22.17 or newer (SvelteKit 3's minimum; CI uses 24) and pnpm 10.33.1,
pinned in `package.json`. With Corepack installed, run `corepack enable pnpm` once;
otherwise follow the [pnpm installation guide](https://pnpm.io/installation).
Commit `pnpm-lock.yaml` when dependencies change; don't generate npm or Yarn lockfiles.

When running `pnpm dev` or `pnpm demo` on localhost, the **Local preview** toolbar switches
between Mobile (390px), Tablet (768px) and Desktop (1280px or wider) without reloading the app.
The preview scales down to fit and remembers the view for that tab. The toolbar is absent from
production builds. Changing the view does not change which database the app uses.
The view switcher uses Obando UI's public `Preview` component, shared with MC Deck Builder.
Arrow keys select and focus the next/previous mode with wrapping; Tab, Enter and Space keep
native button behavior. Viewport changes are immediate, with the packaged Momentum marker
stretching or leaning on hover without moving the real controls. Product theme colors,
viewport sizing and simulation remain local. Reduced motion and forced colors keep selection immediate.

### Full local app preview (no Supabase or PokéAPI)

Run `pnpm install --frozen-lockfile` once, then `pnpm demo` and open
[the full app](http://127.0.0.1:5312/). No `.env`, real account or hosted database is needed.
This runs the real routes, components and form actions against an isolated in-memory database
with the project's migrations and draft rules. Auth, email, Realtime transport and Pokémon
lookups use local fixtures; artwork and external authentication are not live integrations.

The **Local app preview** bar lets you browse as Ada, Ben, Cam or a guest. Choose a trainer to
explore seeded series for gym setup, a live draft, and completed teams/results/history.
Profile editing, invitations, scouting, standings, host controls and public/auth screens use
their normal app routes. New local series can use **Add sample trainers** rather than requiring
other people to join. In a gym, **Simulate next pick** makes the next other trainer's legal pick;
**Autoplay other trainers** continues until your turn. Your own picks still use the real preview
and Draft confirmation flow. Paused and completed drafts cannot be advanced by the helper.
Autoplay stops on navigation, trainer changes or errors.

Sample data resets when the server stops. The preview binds only to localhost; its helper
endpoints and public preview flag are installed only by this runner, never by `pnpm dev` or a
production build. Browser tests use a separate fixture database on port 5399.

### Standalone draft simulator

`pnpm demo:draft` retains the smaller picking-only app in `src/demo`, also on port 5312.
Stop the full preview before running it. It uses 33 local species and three simulated trainers:

- Play as Ada. Press a blue key or enter a name and choose **Preview** to scan a Pokémon.
  Select a name in the evolution family to switch previews without making a pick.
  A lock marks another trainer's pick and a check marks yours. Both stay available to preview,
  with the trainer, round and overall pick number shown instead of **Draft**.
  Use **Draft** to confirm your choice. A capsule carries your pick to its team slot. Interact
  again to skip the animation, or enable reduced motion to skip it entirely.
- **Simulate** makes one opponent pick. A shorter capsule drop highlights the new team slot.
  If the slot is offscreen, a compact reveal shows the pick without scrolling the board.
  **Autoplay opponents** runs Ben and Cam every 1.5 seconds and waits on your turns.
- **Draft phase** replaces the current practice gym with a preset. Try **Snake reversal** for
  two consecutive turns, **Last pick** to reach results, or **No active draft** to start with
  a shuffled order. Each six-round gym ends after 18 unique picks.
- Refresh keeps the practice gym in a demo-only session cookie. **Reset** clears picks, puts Ada
  first and stops autoplay. **Play again** shuffles a fresh gym. This simulates one gym at a time,
  not the full [private series](docs/private-series.md) or production multiplayer.

### Connected app

The home page (`/`) introduces private drafts and links to sign-in and account creation.
Signed-in trainers go straight to [My series](#private-series) at `/series`; a valid invitation
takes priority. Create a private group or review an invitation. The server advances turns
automatically after each accepted pick.

```bash
pnpm install --frozen-lockfile
cp .env.example .env   # then fill in your Supabase project URL and anon (publishable) key
pnpm dev               # http://localhost:5173
```

`PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` are declared in `src/env.ts` and validated
when Vite starts, so `dev`, `build`, `check` and `test` all need them. Placeholder values are fine
for `check` and `test`.

`pnpm install --frozen-lockfile` installs Obando UI 0.7.3 from the versioned archive in `vendor/`.
To upgrade, download the archive and its `.tgz.sha256` file from the exact stable
[GitHub release](https://github.com/chrisjobando/obando-ui/releases/tag/v0.7.3), verify the
SHA-256 against both the checksum file and release asset digest, then copy the archive into
that directory. Update the dependency to `file:vendor/obando-ui-<version>.tgz` in `package.json`
(keep this locator slash-separated on Windows), then run `pnpm install --lockfile-only` and
`pnpm install --frozen-lockfile`. Keep the archive, manifest and lockfile together. The package
includes the library and font licenses. A rollback must also restore callers that use newer APIs;
changing the archive alone is not a downgrade.

`src/app.css` imports `style.css` once, followed by PokeDrafter's palette overrides. In 0.7,
`refined.css` is only a compatibility alias for the same stylesheet and is not needed.
`AppShell` opts into Momentum with one `ob-refined ob-honeycomb` wrapper and `refinedHybrid` action.
The packaged honeycomb scrolls at 25% speed without a second dot-parallax layer. Shared switches
inherit Momentum; sorting and shortlist selects use `selectionMotion`, and the shortlist count
uses `valueMotion`. These effects never delay selection or draft actions and respect reduced
motion. Stat meters retain their nodes between previews so their readings transition rather than
restarting from zero. Ordinary actions and rich portrait/type choices use shared controls.
Expandable series, gym, scouting, portrait and Pokémon-detail sections use the packaged
Accordion, including rich summaries, keyboard control and reduced-motion behavior. Lazy
content, validation reveal/focus, product forms, permission handling and shortlist reordering
remain local.
Trainer rows and the profile drawer keep portraits, roles and results distinct, while ordinary
back/forward navigation uses labelled secondary-button links. Browse keeps its product-specific
PC shell: the cabinet reveals with the opening animation without moving the Close target.
Comparison uses the shared Dialog. Browse retains its native dialog because the shared
Dialog's fixed header cannot preserve the cabinet-contained controls without internal overrides.

The icon theme control uses the packaged segmented `RadioGroup`, including its Momentum marker
and native radio semantics. The profile menu uses `Dropdown` with native navigation links and
a sign-out POST; Turn alerts uses the same floating surface with independent switches that
apply immediately without closing it. The theme defaults
to the system preference and stores explicit light or dark choices in the browser. Device buttons
keep their hit targets stationary, and selected controls remain distinguishable in forced-colors
mode. Reordering updates immediately without moving interactive rows through intermediate positions.
Product-specific preview and capture artwork stays local: accepted picks remain visible during
capture, and dismissing Browse cancels inspection immediately rather than waiting for its outro.

The 0.7.3 adoption pass covered all 53 first-party Svelte files: 32 components, 16 routes,
the standalone draft simulator and four reactive modules. Navigation uses `Link`, series cards use
`LinkCard`, draft completion uses `Progress`, and trainer/evolution records use `DescriptionList`.
Team and leader matchups use `Table`, species stats use `Meter`, and shortlist actions use
`Button`/`IconButton` without changing submission or reorder-focus behavior.
The shared `PreviewShell` owns device sizing and scaling; the local adapter keeps the saved device,
route scroll reset, fixture controls and native top-layer dialog placement. Its development-only
import is separate from the production shell, and all three Vite entry points prebundle the
shared Svelte and preview exports for cold hydration.

App-specific Pokémon artwork, type controls, six-slot parties, capture and scouting interactions,
validation and draft recovery remain local. The brand title stays a plain native home link,
with white text in dark mode and readable contrast in light mode. Other native exceptions are
the cabinet dialog described above, the numeric level-cap field (`TextField` does not support
`number`), and the comparison
table's artwork-bearing column headings (`ComparisonTable` only accepts string item labels).
The postponed guest landing retains its current layout and entry controls until design review.

Database changes go through migrations in `supabase/migrations` (see
[supabase/README.md](supabase/README.md)):

```bash
pnpm exec supabase login       # once, so the CLI can reach the hosted project
pnpm exec supabase link --project-ref fenbegitxegtkfntmodc   # once per clone
pnpm exec supabase db push --remote --skip-vault   # apply pending migrations to the linked project
pnpm db:pull                   # regenerate src/lib/db/types.ts and commit it
```

### Hosted account email

Supabase sends account-confirmation and password-reset emails through **Resend** custom SMTP
(`smtp.resend.com`), not Supabase's built-in email service. SMTP credentials stay in the hosted
Supabase project, never in this repository or Vercel's app environment.

The hosted **Authentication > Rate Limits** settings were reviewed on December 26, 2026:
**25 emails per hour for the project**, with a **1-second minimum interval per user**.
Review these limits alongside Resend's sending limits before inviting a larger group; do not
raise them without checking the provider's capacity. Configure SMTP under
**Authentication > Emails > SMTP Settings**. The [privacy policy](src/routes/privacy/+page.svelte)
discloses Resend's role.

To verify real delivery, use an existing account whose email address is outside the Supabase
organization's team. Request one reset from the production app's `/auth/forgot-password` page,
check the inbox and spam folder, and open the link yourself. It must reach `/auth/reset-password`
without an expired-link error. Do not share the reset URL or token. A successful request response
or a passing local fixture test does not prove inbox delivery.

### Optional Sentry error alerts

The minimal reporter follows the local MC Deck Builder pilot: `@sentry/core` creates error
envelopes and handles transport/rate limits; `@vercel/functions` keeps server reports alive after
the response. No Sentry Vite plugin or automatic instrumentation is used. Replay, usage tracking,
tracing, breadcrumbs and source-code uploads are off.

Only **`PUBLIC_SENTRY_DSN`** is needed. Leave it blank locally. Reporting is disabled in development,
during builds and in the isolated preview, and remains optional for tests. The DSN must be a public
HTTPS DSN for a hosted Sentry project; private DSNs and other hosts are rejected without logging
their contents. No Sentry auth token belongs in this repository or the app's environment.

Production reports cover unexpected client/server `handleError` exceptions plus uncaught browser
exceptions and unhandled rejections. Existing console records and recovery responses remain
unchanged. Each event contains only a generated identifier/timestamp, a generic exception category,
runtime/source and framework route template. It never captures raw messages, stacks, causes, actual
URLs, query strings, emails, tokens, invitation values, cookies or form contents. This intentionally
sacrifices detailed stack traces for privacy. Failed reports do not replace the original error.

Hosted setup was verified on December 27, 2026: the dedicated `poke-drafter` Sentry project
has IP removal, default data scrubbing and an advanced removal rule for **`$user.geo.**`**.
IP removal alone still allows Sentry to derive approximate location, so the extra rule is required.
The active email alert covers new and regressed errors, with a 30-minute notification interval.
`PUBLIC_SENTRY_DSN` is saved in Vercel's **production** environment; no deployment has occurred.

A local production-build rehearsal sent genuine synthetic client, unhandled-rejection and server
errors through the app to hosted Sentry. Stored reports contained generic categories and route
templates, no raw exception messages/stacks, null personal/IP fields and empty geolocation.
The temporary server-error route was removed, and the project owner confirmed receipt of the
alert email. **Deployed-app reporting remains unverified; rollout still needs approval.**

To finish rollout or configure another environment:

1. Keep **Remove IP Addresses**, default scrubbing and the advanced geolocation-removal rule enabled
   in Sentry. Keep replay and performance/usage collection off.
2. Add `PUBLIC_SENTRY_DSN` only to an intended Vercel environment. It is a build-time public variable;
   enabling, changing or removing it needs a new deployment. The current production setting takes
   effect only after an approved deployment. Do not copy private keys or real event contents into
   documentation.
3. On that deployment, verify synthetic unexpected client/server errors using a disposable rehearsal,
   not real account/form data or a permanent public error endpoint. Check stored privacy fields and
   confirm an alert email arrives. Remove the rehearsal before publishing normal use. A local
   production rehearsal proves hosted ingestion, not Vercel runtime behavior or inbox delivery.

To stop reporting, remove `PUBLIC_SENTRY_DSN` and redeploy. Existing Sentry records are managed
separately in Sentry; disabling the app does not delete them. The project's
[privacy policy](src/routes/privacy/+page.svelte) describes this optional processing.

## Scripts

| Script             | What it does                                                               |
| ------------------ | -------------------------------------------------------------------------- |
| `pnpm dev`         | Start the Vite dev server                                                  |
| `pnpm demo`        | Preview the full app with local sample data and group helpers on port 5312 |
| `pnpm demo:draft`  | Run the standalone picking simulator on port 5312                          |
| `pnpm build`       | Production build (Vercel output)                                           |
| `pnpm preview`     | Preview the production build                                               |
| `pnpm check`       | `svelte-kit sync` + `svelte-check` type checking                           |
| `pnpm check:watch` | Type checking in watch mode                                                |
| `pnpm lint`        | `prettier --check` + ESLint                                                |
| `pnpm format`      | Format everything with Prettier                                            |
| `pnpm test`        | Run the Vitest suite once                                                  |
| `pnpm test:e2e`    | Run isolated Chromium tests for account and multiplayer flows              |
| `pnpm db:pull`     | Generate `src/lib/db/types.ts` from the hosted schema (needs login)        |

Before opening a PR, run `pnpm check`, `pnpm lint`, `pnpm test` and `pnpm test:e2e`.
Linux CI also runs `pnpm build` to verify the production output without deploying it.

### Browser tests

After `pnpm install --frozen-lockfile`, run `pnpm exec playwright install --only-shell chromium` once (add `--with-deps`
on Linux if needed). `pnpm test:e2e` starts its own SvelteKit server on `127.0.0.1:5399`.
Leave the port free. No `.env`, hosted project or Docker daemon is needed.

The suite uses the app's routes and form actions with synthetic trainers. It applies the SQL
migrations to a fresh in-memory PostgreSQL database (PGlite) and executes RPCs under the
authenticated role. Fixtures in `tests/` stand in for Supabase Auth, email, PostgREST, Realtime
transport and PokéAPI. The tests check profile persistence, invitation recovery, reconnects,
basic previews, comparison, snake turns, undo, activity, result corrections and a scouted second
gym. Draft-race scenarios use separate fixture trainers so concurrent realtime updates cannot
move another scenario's series list. Browser alerts use a simulated notification API, never real
permission prompts. These tests
don't replace the two-account deployment rehearsal.

## Project layout

```text
src/
  env.ts               public env var declarations
  hooks.server.ts      per-request Supabase client, JWT check, data helpers on event.locals
  lib/                 imported as #lib/... (see package.json "imports")
    components/        draft, pokemon and form components
    db/                generated types.ts, zod schemas, form action helpers
    server/            server-only Pokémon lookups and private series queries
  routes/
    (app)/             series home, invites and gym boards
    (auth)/auth/       signin, signup, create-profile, signout, email confirm
supabase/
  migrations/          SQL migrations (schema + RLS policies)
```

## Pokédex

Expand **Team analysis** under any team in a live draft, results or the simulator. The counts
show how many teammates are weak, resistant or immune to each incoming type. A weakness is
unprotected when nobody on the team resists or is immune. **Cover** counts teammates with
at least one own-type attack that would be super effective against a pure type, not actual
learned moves, abilities or items.

The six keys show **Recommended** picks by default. Ranking considers the gym specialties,
same-type attacks against the leader's actual team, unprotected weaknesses and repeated types
on your current team, and default-form base stats. The shortlist favors distinct type combinations
and never recommends taken species. See **Draft fit** in the preview for the reasoning.

Search by name or national number (for example `#025`). Clear the search to return to your
shortlist. Star a species in its preview or in **Browse** to save it to **Favorites**. Stars are
stored per trainer in this browser, not on the server. The keys show the six most recent favorites.
**Browse** opens the full-screen PC. Choose **Close** or press Escape to return to the handheld
with your selection. Reduced motion skips the device swap. Filter by type, generation or
availability, and sort by matchup, number or base stats. **Recommended** puts the six handheld
picks first, ordered by score. Filters narrow that same shortlist rather than assigning new badges. **Draft score**
sorts purely by the number on each card, including taken species unless filtered out.
Gold trim marks recommendations, a lock marks another trainer's
pick and a check marks yours. Select a card to inspect all six base stats and evolution stages
beside the grid, or in the details drawer on phones. Close the drawer to return to the same
filters. Expand the details to see abilities and evolution requirements when available.

On phones, **Filters** temporarily replaces the grid. Choose **Done** or press Escape to return
to the results without losing your comparison. The filter button shows the selected type and
generation. Press Tab or tap the PC to skip the opening animation.

Choose **Compare** on two cards, even across different searches, to see their types, availability,
stats, gym matchup and draft score side by side. Higher values are highlighted. The comparison
uses the current board without requesting live details. Close it to keep browsing, or remove a
name from the comparison bar to swap in another species. Closing Browse clears the pair.

If PokéAPI is unavailable, **Basic preview** shows catalog types, weaknesses and base stats.
You can still draft an available species on your turn or use **Retry details** to load the
full preview. Only full previews are reused in the same open Pokédex until the turn changes.
Draft availability and matchup scores still come from the current board.
Only **Draft** commits a pick. The isolated simulator uses only its 33 local species.

In a private series, open **My shortlist** above the Pokédex to add favorites and move them
up or down. The list follows you from preparation into that gym in the same browser. Removing
an entry doesn't unstar it. You can reorder while waiting; during preparation and on your turn,
the list shows the first available choice and who took any unavailable picks. Select a name
to preview it. The list never reserves a species or picks automatically. Each gym starts fresh.

`src/lib/series/baseStats.json` is keyed by national species ID. Its rows contain the generation,
HP, Attack, Defense, Special Attack, Special Defense and Speed, from the default form in
[PokéAPI's `pokemon_species`, `pokemon` and `pokemon_stats` data](https://github.com/PokeAPI/pokeapi/tree/master/data/v2/csv).
Update it alongside `src/lib/species.json` when expanding the catalog.

## Private series

After applying all [current migrations](supabase/README.md#migrations) to your development database, open
**My series**. If you already belong to a group, expand **Host a series** or **Join a series**.
Create a series to join it as its playing host. Send the group invite to another
trainer. They can open the link directly or paste the link or code into **Join a series** on the
home page. Sign in or create a trainer, review the group name, then select **Join series**.
Opening the link alone doesn't add a member. Hosts can replace a link without removing members.
The lobby updates through Realtime; **Refresh** also reloads the roster. Only members can read it.
If you lose your connection, the app reloads the latest state when you reconnect. If a save
is unconfirmed, refresh and check whether it was recorded before submitting again.
Keep the draft tab open to see **While you were away** on reconnect. It lists missed picks
in order. If the host also made changes, such as undoing a pick, check the refreshed teams
instead. The recap disappears when dismissed or when the board changes.

**My series** puts groups awaiting your pick first. The page and browser tab show **Your turn**
for an active, unpaused pick. The series dashboard and gym tab show the same cue for that group.
Open **Turn alerts** to change sound and notifications in the packaged Dropdown, with its animated
chevron and floating surface rather than an expanding page section. Its two independent Switch
controls apply immediately without closing the menu or requiring Apply. The same control appears
in My series, individual series and the active gym. Escape or clicking outside dismisses it;
reopening keeps your settings.
**Turn sound** is off by default. Switch it on to preview Dex Ping and hear it for new picks
in this tab, including consecutive snake turns. Refreshing or opening a page does not replay
the current turn. The switch applies only to this tab, not to other trainers or devices.
**Browser alerts** is a separate opt-in switch. Turn it on to request notification permission.
In supported browsers, a new turn shows a generic notification when the tab is hidden or unfocused.
Keep **My series** open for all your groups, or stay on a series or live gym for just that group.
Closing the tab stops alerts. No notification subscription or email is required.
`static/dex-ping.wav` is an original 272 ms cue rendered with [ZzFX](https://github.com/KilledByAPixel/ZzFX);
playback needs no synth dependency. Visual alerts work even when the browser blocks sound.

The host can use **Manage series** to rename the group. Before the first draft, removing a trainer
also replaces the invite link. Send the new link to anyone still joining. Completed groups can be
archived for everyone. Open **Archived** in My series to review results or restore a group as the
host. Restoring does not reopen the draft.

Before the first gym and between gyms, the host’s valid edits are shared automatically. Other
trainers can inspect the upcoming gym and expand opponents to see weaknesses. **Prepare your picks**
shows recommendations for the latest shared settings, excludes earlier picks from the shortlist
and uses the same browser favorites as the live draft. Browsing cannot reserve or draft a species.

Allow your app's `/auth/confirm` URL (including the `invite` query parameter) in Supabase Auth
redirect settings for email confirmation. The invite survives sign-in, signup and profile creation.

1. With at least **two trainers**, including the host, choose **Set up gym** and name the gym.
   Optionally choose up to two specialties to suggest a name. Expand **Leader details** to set a leader and level cap or
   enter up to six opponents. The Pokédex evaluates each specialty separately, not as one
   dual-type opponent. With a single specialty, **Load Pixelmon preset** fills an editable roster for the ten
   [base-mod gyms](https://pixelmonmod.com/wiki/Gym). The cap is a reminder, not a pick restriction.
   Choose **Start gym** to close invitations and lock the roster for the series. Everyone can open the live
   draft from the series page.
2. The order is shuffled once per gym and reverses each round. Each accepted pick advances the
   turn automatically. At a reversal the same trainer makes two separate picks. If someone
   disconnects, the turn waits for them. **Your pick in N turns** counts the picks before your
   next slot, not elapsed time. The board calls out consecutive picks and hides the countdown
   when paused or out of picks. **Refresh** reloads the saved board. The host can **Pause draft**
   to block picks. While paused, **Undo last pick** asks for confirmation, returns that species to
   the pool and restores its trainer’s turn. **Resume draft** continues the same order. A completed
   draft cannot be reopened.
   Below the Pokédex, expand **Draft activity** for the round order and saved picks, newest first. The feed
   updates with the board, removes undone picks and remains available in results.
   Open **Scout the gym** to inspect the opposition. In the Pokédex, **Moves vs. leader’s team**
   compares attacks of the previewed species' types against each opponent's combined types.
   These multipliers ignore abilities, items and movesets. The leader's roster never reserves picks.
3. After six rounds, return to the series to review results. The host can start a fresh gym or
   permanently **End series**. Earlier picks stay unavailable, but their evolutions remain
   separate species. Saved teams are still readable if PokéAPI is unavailable.
4. After playing outside the app, open a completed draft under **Gym results**. Expand **Earlier gyms**
   for older results or follow **Next pending** as host to jump to a trainer. The host records
   **Win** or **Loss** for each trainer, including themselves. **Clear** restores **Pending**.
   A win earns one badge for that gym. Corrections update the badge count, even after the series
   ends. Recording results is optional and never blocks the next draft.

The series dashboard shows the current draft, remaining species and gym history. Standings
rank trainers by badges only; ties share a place (1, 1, 3). Open a trainer’s row for their
series record, badge case and picks by gym. **Specialty collection** shows the distinct types
from gyms that trainer won. A dual-specialty win collects both types but still earns one badge.
Correcting a result updates the collection. Win rate excludes pending results. Only you see
your browser’s favorites.

The [design notes](docs/private-series.md) describe the rules. The local simulator is independent
of private series.

## Auth and data access

The public homepage describes private drafts and links to sign-in and account creation.
Signed-in trainers go straight to **My series**. A valid invitation on the homepage takes
priority and continues to invitation review, including when you need to sign in first.

Continue with **Google** or **Discord**, or sign up with email and password and confirm your email.
Then enter your trainer name on **Create your trainer**. Keep the default
portrait, expand **Customize portrait**, or use **Randomize** to try another look. **Start your journey** saves
both the name and portrait and takes you to **My series** or back to your pending invitation.

Open your trainer portrait in the top right and choose **Profile & settings** to edit your name,
customize your portrait, connect a sign-in method or change your password. The menu also includes **My series** and
**Sign out**. Press Escape to close it and return focus to the portrait.
The version in the shared footer and at the bottom of **Profile & settings** comes from
`package.json`. The footer version links to the project's releases.
Choose **System**, **Light** or **Dark** under **Appearance**. The theme applies immediately
in this browser. When signed out, use the theme picker in the header.
Choose a face style, hairstyle (including Braids), skin tone and hair color (including Indigo
and Rose). **Hat & jacket** changes both colors together, with Teal and Graphite among the
options. Your saved portrait appears in standings, trainer profiles and team cards
across your series. Name changes apply only to new series. From **Sign in**,
choose **Forgot password?** to request a Supabase recovery email. Open the link in the same
browser that requested it. After updating your password, you can continue a pending invitation.

To add Google or Discord to an existing trainer, sign in with your current method first and use
**Connect Google** or **Connect Discord** in **Profile & settings**. This also supports a provider
with a different email. Supabase can automatically link verified identities sharing an email;
PokeDrafter does not merge separate accounts or transfer their series. An identity already
attached to another account cannot be moved through these controls. Social-only accounts can
choose **Set a password** to add email/password access. Invitations survive either sign-in route,
and you still choose whether to join.

The public **Privacy policy** and **Terms of use** links in the footer are available before and
after sign-in at `/privacy` and `/terms`. The policy describes account and provider information,
private series, browser storage, service providers and retention. Both pages link to the shared
support contact, `obando-app-support@googlegroups.com`. Contacting support does not automatically
delete an account or shared content; there is no self-service account deletion or in-app
privacy-request form. Repository tests do not verify email delivery or support responses.

`src/hooks.server.ts` creates a Supabase server client per request and verifies the session JWT
once with `getClaims()`. Row level security limits series data to members. The server resolves
species using the bundled catalog. Supabase checks the current gym, revision, turn, trainer and
species availability before accepting a pick. See the [database guide](supabase/README.md).

## Deployment

Apply the [database migrations](supabase/README.md#migrations) through
`20261221013050_trainer_palette_options.sql` before deploying this version. The dashboard
requires `series_lobby_snapshot`, and the new portrait choices need the expanded constraint.

1. Import the repository into Vercel from `main` using the SvelteKit preset, repository root
   and Node.js 24. `vercel.json` sets `pnpm install --frozen-lockfile` as the install command
   and `pnpm build` as the build command. Enable Corepack (`ENABLE_EXPERIMENTAL_COREPACK=1`) so Vercel uses the
   `packageManager` version. Set `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY`
   in the production environment before building. Use the public browser key, never a service key.
2. In Supabase Auth, set the site URL to your deployed HTTPS origin and allow the app's
   `/auth/confirm` callback with both `invite` and `next` query variants, including
   `next=/auth/reset-password` with or without an invitation. Check that a fresh
   sign-up from an invitation returns to the correct group after email confirmation.
   Complete [social sign-in setup](#social-sign-in-setup) before rolling out Google and Discord.
3. In Vercel **Build and Deployment → Deployment Checks**, add the GitHub Actions `check` job
   from the `CI` workflow as **Blocking** for production. Use **Show all checks** if needed.
   On the next `main` deployment, verify promotion waits for the matching commit's check to pass.
4. In two separate browser profiles, sign in with different test trainers. Create a dedicated
   private series, join it, and verify that the roster and gym preview update without refreshing.
   Pause, resume, and draft across a snake reversal. Disconnect one client for a pick and
   reconnect it. Confirm the teams agree, earlier picks stay taken in the next gym and
   badge corrections update both standings. This rehearsal writes real data; archive the
   completed test group when finished.

On Windows, `pnpm build` can fail with `EPERM` when `adapter-vercel` creates symlinks.
Enable Windows Developer Mode or build on Linux, then rerun the build. This permission issue
doesn't affect `check`, `lint` or `test`.

### Social sign-in setup

Google and Discord use the existing Supabase Auth project; no trainer or series migration is
required. The buttons alone do not enable a provider. Until configuration is complete, an
unavailable provider returns a notice and email/password remains usable.

1. Create a Google **Web application** OAuth client and a Discord application. Register the
   Supabase Auth callback shown in the project's provider settings as an authorized redirect
   URI in both providers: `https://<project-ref>.supabase.co/auth/v1/callback`. This is the
   provider callback, not the PokeDrafter callback. Configure the Google consent screen and
   any testing-user restrictions before attempting sign-in. For public access, complete Google's
   production branding requirements with real, publicly accessible URLs on your domain. The privacy
   policy URL is `https://pokedrafter.chrisobando.dev/privacy` after this version is deployed;
   do not configure an undeployed URL or treat enabling Google in Supabase as publishing the
   Google app. The homepage must describe the app rather than only redirect to sign-in.
2. Enable Google and Discord in Supabase Auth **Providers** with their respective client IDs
   and secrets. Keep client secrets only in the provider and Supabase settings, never in the
   repository, public environment variables or browser code. Use Supabase's normal Google
   and Discord sign-in scopes; no Discord bot installation or permissions are needed.
3. Enable **Allow manual linking** in Supabase Auth configuration so signed-in trainers can
   connect identities from settings. Leave Supabase responsible for identity verification
   and linking; do not rewrite trainer IDs or merge accounts in SQL.
4. In Supabase Auth **URL Configuration**, keep the production site URL and existing
   `/auth/confirm` redirects, and add `https://pokedrafter.chrisobando.dev/auth/oauth`.
   Add `http://localhost:5173/auth/oauth` if using the default local dev origin, and the exact
   `/auth/oauth` URL for each trusted preview or other local origin being tested. Do not
   allow arbitrary preview domains. OAuth invitation context is stored in a short-lived,
   HttpOnly cookie, so the app callback itself does not need invitation query variants.
5. Before production rollout, rehearse both real providers in a dedicated browser profile:
   create a trainer from an invitation without joining early, return to an existing trainer,
   cancel and retry, and connect a different-email identity from settings. Confirm the trainer
   and series stay the same and email/password still works. Use only dedicated test accounts.
   The isolated Playwright fixture proves app behavior, not provider credentials, consent,
   Supabase linking settings or the hosted redirect allowlist.

### Troubleshooting

When a server error page shows an error reference, look up its `referenceId` in the server's
`request_error` logs. These records include the route template, method and status, not the
request URL, form contents or thrown value. Unexpected client navigation errors log
`navigation_error` in the browser only. No external monitoring service is required.
**Reload page** requests the page again without resubmitting the last action. Confirm whether
a pick or profile change was saved before retrying it.

## Copilot and agent tooling

`.github/copilot-instructions.md`, `.github/instructions/` and the skills in `.github/skills/`
(`add-migration`, `verify`, [release](.github/skills/release/SKILL.md)) guide Copilot.
Use `/release` to prepare a version or publish a verified deployment on GitHub.
`.github/mcp.json` (Copilot CLI/app) and
`.vscode/mcp.json` (VS Code) add the Svelte MCP server and a read-only Supabase MCP server for
this project (sign in with OAuth on first use). `.github/github-app.yml` defines Setup/Run/Verify
scripts for the GitHub Copilot app; Setup runs `pnpm install --frozen-lockfile` and `scripts/copy-env.mjs`, which
copies the root checkout's `.env` into new worktrees.
