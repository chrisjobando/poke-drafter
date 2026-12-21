# Changelog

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
