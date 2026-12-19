# PokeDrafter | Private series

The [connected series flow](../README.md#private-series) runs at `/series` with the series migrations installed. The board at `/` still uses a standalone draft with manually managed turns. The prototype and original delivery plan below are design references.

## Try the prototype

The [Summit Circuit prototype](series-preview.html) is a standalone HTML file. From the repository root, serve just the documentation directory:

```sh
python -m http.server 5311 --bind 127.0.0.1 --directory docs
```

Open [the local draft board](http://127.0.0.1:5311/series-preview.html). No npm install, accounts, API keys or database are required.

1. Start as Ada, the playing host. Use **Invite trainers** to simulate a fourth trainer or open the demo link in another tab of the same browser profile.
2. Name the gym and select **Start draft**. When someone else is picking, simulate their pick or switch to them with **View as**. On your turn, choose a species and confirm the pick. The next turn starts automatically.
3. As Ada, use **Jump to last pick** to fill the intervening turns. Complete the last pick, inspect **Results**, then start another gym. The teams reset but previously drafted species remain **Taken**.

This demo uses 60 sample species and saves one mock series in browser storage. **Reset demo** clears that series across tabs on the same origin. The role switcher, simulated picks and invite link are for design review, not real authentication or multiplayer access.

## Product goals

**First milestone:** a playing host creates a series, shares a link and sees only the trainers who join. A new trainer can follow that link through account creation and arrive in the same lobby. A second group cannot see the first group's roster. No one needs the Supabase dashboard.

**First playable release:** those trainers finish a gym, open their saved teams, then start a second gym with a new order, empty teams and every previously picked species still marked taken. The real game happens elsewhere.

## Confirmed rules

- One series, one invited group, a fresh team of six per trainer at each gym. At least two trainers are required, including the playing host.
- Join by link and sign in. Only series members see its roster, live picks and history.
- Shuffle once at the start of **each gym**, then snake each round. **Advance automatically on a successful pick** (supersedes the earlier manual confirmation decision). The host starts each gym, not each turn.
- Up to two gym specialties, leader, level cap and opposing team are optional scouting information, not eligibility controls. A pick removes that species in all forms for the entire series, for everyone. Evolutions remain separate: Pikachu removes neither Pichu nor Raichu.
- Save viewable teams by gym. No export or in-app battles. Existing teams and picks stay separate and unchanged; no import, deletion or carry-over.
- After drafting, the host can record or correct each trainer’s battle result. Each win earns one gym badge. Pending results do not block progression.
- The host can pause, undo the latest pick while paused and resume. No skip, automatic timer or substitute picks. Completed drafts stay locked.
- Standings use badge counts only, with shared ranks for ties. Trainer records and draft history are scoped to the series.
- Deployment is deferred.

## Walk through one game

| Moment        | Player experience                                                                                                                                                      | Host control                                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| My series     | Resume a lobby, live draft or completed series. The current standalone board stays reachable at `/`.                                                                   | Create a named series. The host is automatically its first member.                                    |
| Lobby         | Open the invite, sign in or create a profile, join once, see names. Reopening the link doesn't duplicate a member.                                                     | Copy the invite link and name the first gym. Starting the first gym fixes the roster for this series. |
| Gym start     | See the saved order, current round, who is picking and who is next. Reloading never reshuffles.                                                                        | Start the gym. No manual editing of trainer IDs or round numbers.                                     |
| My turn       | Search all supported species, see whether one is already taken and where, preview details, commit a pick. A failed pick retains a matching selection and explains why. | Same controls when the host is picking.                                                               |
| Between turns | Everyone sees the committed pick and the new active trainer together. The last trainer in a round immediately picks again to open the next round.                      | None. A failed pick leaves the turn unchanged.                                                        |
| Gym complete  | Each trainer has six slots filled. Results are viewable by gym and trainer even if PokeAPI is unavailable.                                                             | The last pick completes the gym. Start another named gym or end the series.                           |

**Concrete rehearsal:** Gym 1 shuffles to Ada → Ben → Cam. Round 2 is Cam → Ben → Ada. Cam makes two separate picks back to back. After the first, show “Your pick again” and a fresh selection; never reuse the first submission. After 18 picks, Gym 1 is complete. Gym 2 shuffles again, starts at round 1 with empty teams, and excludes all 18 species. A different series can pick any of them. A new shuffle may legitimately return the same order.

## Architecture decision

**Keep the stack.** The existing SvelteKit app, Supabase Auth/Postgres/Realtime, trainer profiles, form actions, Pokémon details, type chart and avatar components are useful. The problem is that the current board uses a global active draft, every trainer account and gym-scoped keys. A dashboard on top of that would faithfully administer the wrong rules.

**Add a series model beside the legacy board.** No rewriting applied migrations, retroactive series inference, destructive backfill, global admin promotion, new service, queue, generic repository framework or second app. Keep legacy `/` and its actions functional. Introduce `/series`, `/join/[code]`, `/series/[seriesId]` and `/series/[seriesId]/gyms/[gymId]` for the new flow. The live and finished gym use the same team display. Add navigation between the old and new experiences; changing the default landing page is a later decision.

| New record       | Responsibility and invariant                                                                                                                                                                                                                                                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `series`         | Name, playing host's trainer ID, lifecycle, monotonic revision. Host is inserted as a member in the same transaction.                                                                                                                                                                                                                                              |
| `series_members` | One `(series_id, trainer_id)` per participant. No separate global host role. Capture the display name used for results.                                                                                                                                                                                                                                            |
| `series_invites` | Opaque join code represented by a digest, scoped to a series. Never sent with the board. Admission ends at first gym start; existing members can return.                                                                                                                                                                                                           |
| `series_gyms`    | A visit, not a global gym definition: series, position, label and status. At most one active visit per series. Identical gym names do not share teams.                                                                                                                                                                                                             |
| `series_turns`   | Six rounds of ordered slots per gym, one per member per round. Each slot identifies the member and holds either no pick or a canonical species ID and pick time. Names and types come from the local catalog. Unique `(series_id, species_id)` for filled slots and `(gym_id, turn_number)` for order. Composite references tie gym and member to the same series. |

**No second copy of teams, history or availability.** Group filled slots by gym and member for teams; group by species for availability. Store the randomized schedule. The first unfilled slot in turn order is always current; filling it advances play automatically. Filling the last slot closes the gym. No separate cursor, round counter, host acknowledgement or timer is needed.

### Control flow and contracts

- **Session:** keep request authentication and the Supabase client in `src/hooks.server.ts`. Do not add series helpers to `App.Locals`. Use small server modules in `src/lib/server/series/` called by thin page loads and actions. Keep UI-only selection in the current Svelte factory.
- **Create/join:** `createSeries({name}) → {seriesId, inviteUrl}`, `joinSeries({code}) → {seriesId}`. The server obtains trainer identity from the current session. Preserve only a validated local join destination across sign-in, signup, confirmation and profile creation. No roster in the invitation landing page before joining. Repeated joins are idempotent. No raw invite code in the general board response.
- **Host actions:** `startGym({seriesId, label, expectedRevision})`, `finishSeries({seriesId, expectedRevision})`. Host-only. Each transaction locks the series, checks the current revision and legal state, then changes the revision once. Starting a gym shuffles the frozen roster once and stores the six snake rounds. Finishing preserves results.
- **Trainer actions:** `previewSpecies({speciesId}) → details`, `pick({seriesId, gymId, turnNumber, speciesId, expectedRevision})`. Resolve canonical species identity and metadata before locking. In one database transaction lock the series, verify revision, gym, first unfilled turn and assigned member, record the unique pick, complete the gym if no turns remain, and increment the revision once. A stale retry cannot consume the next slot even for the same trainer. Any failure rolls back the entire change. No direct client writes to protected turn columns. Host controls do not override trainer eligibility.
- **Reads:** `getBoard(seriesId)` returns `{seriesId, revision, status, viewerId, hostId, members, gym, currentTurn, nextTurn, slots, taken}`. Member summaries: `{trainerId, displayName}`; gym: `{id, label, position}` or null; turn: `{number, round, trainerId}` or null; slot: `{turnNumber, trainerId, speciesId, name, avatarUrl}` with nullable pick fields. `taken` maps species IDs to gym and trainer IDs. `getResults(seriesId, gymId)` returns that completed gym's roster and slots only. `listSeries()` returns the viewer’s series summaries. No full profile rows, auth IDs or entire Pokédex details in board data.
- **Consistency:** successful board actions return the committed revision, then the actor reloads that board; do not depend on receiving one's own event. Use member-scoped RLS for new tables, restricted transaction functions for changes, and subscribe to the series revision. On a newer revision, initial subscription or reconnect, reload the scoped snapshot. Coalesce concurrent reloads; discard older results. Preview never refreshes the board. Use existing `success`/`fault` helpers, field errors for invalid input, a conflict message and fresh board on stale turns or taken species. Do not expose another series to nonmembers.
- **Catalog:** the local catalog covers national species IDs 1–1025. It supplies names and types for search, validation and saved teams. PokéAPI provides rich preview details. If there are not enough available species for another gym, show picks needed versus available before starting it.

## Delivery plan

Settle the shared types and example states first. Then the foundation, lobby and catalog can proceed in parallel with disposable fixtures, not live project data.

| Milestone               | Scope                                                    | Depends on              | Done when                                                                                                                                                                                  |
| ----------------------- | -------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0 · Contracts           | `src/lib/series/types.ts` and synthetic fixtures         | Confirmed rules         | Examples cover the lobby, picking, automatic handoff and completed gyms.                                                                                                                   |
| A · Series foundation   | New migrations, database tests and local type generation | 0                       | Creation and joining are atomic. Two groups cannot see each other's records. Existing teams are unchanged.                                                                                 |
| B · Invite and lobby    | Auth redirects, invite route, series list and lobby      | 0; integrate with A     | New and returning trainers reach the intended lobby. Invalid invites are explained and repeated joins do not duplicate members.                                                            |
| C · Catalog and preview | Species index, server lookup, search and selection       | 0                       | All supported species are searchable. Only the latest preview appears, without reloading the board. Standalone lookup still works.                                                         |
| D · Turns and results   | Transactional commands and database tests                | A + C                   | The shuffle persists. Successful picks advance exactly once, even across round boundaries. Failed picks and stale retries do not advance. New gyms start empty and exclude previous picks. |
| E · Scoped board        | Board query, series routes, team components and Realtime | A + B; integrate with D | One scoped read shows the turn, teams and availability. Two clients agree after reconnects and out-of-order events.                                                                        |
| F · Rehearsal           | Navigation, integration fixtures and documentation       | A–E                     | Complete two gyms, revisit the first gym, verify group isolation and confirm the standalone draft still works.                                                                             |

**Review points:** show a lobby first (A + B), then a complete cycle (C + D + E), then the two-gym rehearsal (F). Run focused tests for each milestone and the full repository gates after integration: `npm run check`, `npm run lint`, `npm test`. Build off Windows per the [verification guide](../.github/skills/verify/SKILL.md). Follow the [migration guide](../supabase/README.md) and never edit an applied migration.

## Review decisions still open

**Landing page:** keep `/` as the standalone draft initially. Decide whether the series list should become the home page after the first playable release.

## Audit baseline

At `e588ea5`, loading an existing team took seven database reads across three waves, including a duplicate own-team read. A successful preview could rerun them. In a synthetic eight-trainer, forty-pick board, the original JSON model was 18,411 bytes versus 5,163 bytes when projecting only the fields needed for the same visible output. That comparison excludes new series metadata, real SQL and network time. Treat it as a design estimate, not a production benchmark.
