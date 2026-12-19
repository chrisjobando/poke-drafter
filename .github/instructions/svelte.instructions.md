---
applyTo: '**/*.svelte,**/*.svelte.ts'
---

# Svelte components

- Type props with an `interface` and destructure them from `$props()`, giving defaults there.
- Derive values with `$derived`/`$derived.by` instead of an `$effect` that writes to `$state`;
  keep `$effect` for real side effects (subscriptions, DOM work) and return a cleanup function.
- Accept content with `children: Snippet` (or named snippets) and render it with
  `{@render children?.()}`.
- Shared reactive state lives in `*.svelte.ts` modules as factories that return an object with
  getters/setters over `$state` (see `src/lib/components/store/pokemonSelectionStore.svelte.ts`).
- Use `@chrisjobando/obando-ui/svelte` components and the shared `--ob-*` theme roles.
  Use Tailwind utilities for layout; keep product artwork and draft rules local.
- Re-export new components from their folder's `index.ts`; pages import them from
  `#lib/components/<folder>/index.ts`.
- Build internal links with `resolve()` from `$app/paths`.
- Read form action results from the `form` prop and progressively enhance forms with `use:enhance`
  from `$app/forms`.
- Realtime subscriptions use the browser Supabase client from layout `data.supabase`; remove the
  channel in the effect cleanup.
