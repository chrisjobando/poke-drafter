# Changelog

## 1.2.3 — 2026-12-27

- Show Pokémon sprites in drafted team slots, recent picks, draft activity and gym recaps.
  Capture animations use the same sprites, with a letter fallback if an image cannot load.
- Keep the destination slot numbered until the Pokéball lands and its yellow sparkle finishes.
  Picks and accessible updates remain immediate; skipping or reducing motion reveals the team
  sprite without waiting.
- Refresh the guest homepage with a responsive hero, clearer account entry points and
  invitation guidance.
- Keep a basic Pokémon preview available when live PokéAPI details fail, including a sprite
  served separately from the API.

No database migration or new provider configuration is needed. Sprites load from PokéAPI's
public GitHub artwork; unavailable images do not block drafting. The standalone draft simulator
continues to use letter placeholders. A private pre-release database export was created and
checked with an offline replay; this was not a full hosted Supabase restore.

## 1.2.2 — 2026-12-27

- Upgrade Obando UI to the verified official 0.7.3 archive. Use shared cards, links,
  progress, tables, stat meters and shortlist controls where their behavior fits.
  Keep Pokémon artwork, scouting, capture and draft recovery app-specific.
- Keep the navigation title plain and undecorated, with white text in dark mode and
  readable contrast in light mode.
- Use the shared device preview without remounting the app or losing unsaved input.
  Turn-alert controls remain reachable on narrow screens.
- Recover clearly from uncertain picks, settled responses, consecutive turns and
  superseded reconnects. Reset-password errors preserve the invitation and explain
  how to request a fresh link.
- Report unexpected production failures to Sentry using privacy-minimized events;
  do not send raw errors, stacks, URLs, request bodies or trainer information.

No database migration is needed. Error alerts require `PUBLIC_SENTRY_DSN` and the
documented hosted IP-removal and data-scrubbing configuration. Email delivery uses
the separately configured Supabase SMTP provider. The postponed guest landing
redesign is not included.

## 1.2.1 — 2026-12-24

- Upgrade Obando UI from 0.5.1 to the verified official 0.6.0 release archive.
  Existing screens and draft interactions remain unchanged; new interaction components are not
  enabled by this dependency update.
- Validate the full production build on Linux, including Vercel adapter packaging. The release
  branch is excluded from automatic Vercel deployments; production rollout follows merging to main.

No database migration or provider configuration change is needed. Favorites and shortlists remain
in the browser where you saved them. Interaction experiments stay local and are not part of this release.

## 1.2.0 — 2026-12-24

[Open PokeDrafter](https://pokedrafter.chrisobando.dev/) to draft with your group.
This release includes all changes since the published v1.0.1 release.

- Explore the new public homepage, privacy policy and terms before signing in. Returning
  trainers go straight to **My series**, and invitations still take priority.
- Continue with Google or Discord, or keep using email and password. Connect a provider from
  **Profile & settings** to keep your existing trainer and series. Invitations survive sign-in
  and trainer creation; joining a series still requires confirmation.
- Enjoy consistent controls and Momentum feedback across themes, portraits, forms, shortlists,
  scouting and trainer standings, powered by Obando UI 0.5.1. Profile and turn-alert menus float
  above the page; comparison opens in a shared dialog.
- Keep drafting without animation delays: action targets stay stationary, stat readings transition
  between previews and accepted picks remain visible during capture. Closing Browse cancels
  inspection immediately. Reduced motion, keyboard navigation and forced-colors selection remain
  supported.
- Preview the full app locally with `pnpm demo`: synthetic trainers, setup, live drafts, results,
  invitations and legal opponent-pick simulation run without hosted accounts or a database.
  The smaller picking simulator remains available as `pnpm demo:draft`. Development and deployment
  use the pinned pnpm version and frozen lockfile.

No new database migration is needed. Social sign-in requires Google and Discord provider setup,
manual identity linking in Supabase Auth and the app's `/auth/oauth` callback allowlist.
Existing accounts are not merged or moved. Follow the
[provider setup and rehearsal](README.md#social-sign-in-setup); real provider consent and callbacks
must be verified separately from the isolated browser suite before rollout.

Battles still happen outside PokeDrafter. Favorites and shortlists stay in the browser where you
saved them. The local preview uses fixtures, not live authentication or Realtime transport.
Account deletion is not self-service; see the privacy policy for support.

## 1.1.2 — 2026-12-20

- Continue with Google or Discord, or keep using email and password. Invitations stay with you
  through sign-in and trainer creation; joining a series still requires your confirmation.
- Connect Google or Discord from **Profile & settings** to keep your existing trainer and
  series, including when the provider uses a different email. Connected methods appear there.
  Accounts created with a social provider can also set a password.
- Cancelled, expired or unavailable connections return a clear message without blocking email
  sign-in. Returning to the page restores the social sign-in buttons.
- Find the public privacy policy and current app version in the footer, before or after signing in.
- Development and deployment now use the pinned pnpm version and frozen lockfile installs.

No new database migration is needed. Before rollout, configure both providers, enable manual
identity linking in Supabase Auth and allow the app's `/auth/oauth` callback. Existing accounts
are not merged or moved. Follow the [provider setup and rehearsal](README.md#social-sign-in-setup);
real provider consent and callbacks must be verified separately from the isolated browser suite.

## 1.0.1 — 2026-12-20

[Open PokeDrafter](https://pokedrafter.chrisobando.dev) to pick up your series where you left off.

- Find the Pokédex directly below your turn and shortlist. Scouting, round order and activity
  are still available below the device. Open **Turn alerts** to change sound and notifications.
- Jump to setup or preparation from the lobby. Returning trainers can expand the host, join and
  portrait controls when needed. The live lobby no longer reports an unfinished draft as saved.
- On phones, edit filters without crowding the results. **Done** or Escape brings back the grid
  and comparison pair. Interacting with the PC skips the entire opening sequence.
- Keyboard focus follows shortlist edits. New turns, reordered picks and newly earned badges
  get brief visual feedback that respects reduced motion.
- Hosts can jump to pending results. Win, Loss and Clear stay aligned, with save confirmation
  beside the trainer.

No database migration is needed for this update. Favorites and shortlists remain in the browser
where you saved them.

## 1.0.0 — 2026-12-20

[Open PokeDrafter](https://poke-drafter.vercel.app/) to start a private Pokémon draft with friends.
This first stable release tracks your group from the first pick through the final gym standings.

### Start a series

Create a trainer, host a series in **My series** and share the invite with at least one friend.
Wait for everyone to join before starting the first gym. Each trainer drafts six Pokémon per gym.
The order reverses each round, and a species picked in one gym stays taken for the rest of the
series. Evolutions count separately.

### Plan and play

- Scout the gym leader’s team, compare two Pokémon side by side and see which picks cover your
  team’s weaknesses. Basic previews keep drafting available when live detail requests fail.
- Follow picks in real time, see how many turns remain until yours and catch up on missed picks
  after reconnecting. Hosts can pause the draft, undo the latest pick while paused and resume.
- Customize your trainer portrait, revisit past teams and collect badges for gym wins. Hosts can
  correct results, and trainers with the same badge count share a rank.

### What to know

Battles happen outside PokeDrafter. Favorites and gym shortlists stay in the browser where you
saved them. Browser alerts are optional and require a supported browser with the tab open.
