---
name: release
description: >-
  Prepare or publish a versioned PokeDrafter release. Use for a release readiness check,
  version bump, release notes, or tagging a verified production commit and creating its
  GitHub release. Not for routine deployments, pull requests or npm publishing.
---

# Release PokeDrafter

1. **Establish scope.** Honor read-only, prepare-only and publish requests separately. Confirm
   the intended version if unspecified. Inspect the branch, HEAD, staged and unstaged changes,
   untracked files, fetch URL and all push URLs. Verify the repository and default branch with
   GitHub. Fetch `main` and pin `FETCH_HEAD`. Stop for unrelated work, divergence, a conflicting
   tag or release, or an unfinished Git operation. Never move a published tag.
2. **Prepare.** For a new version, run `pnpm version X.Y.Z --no-git-tag-version --ignore-scripts`.
   Check the version in `package.json`; `pnpm-lock.yaml` does not store the root package version.
   Do not change dependency versions. **Profile & settings** displays the package version automatically.
   Add a dated `## X.Y.Z` entry to [the changelog](../../../CHANGELOG.md). Describe the net
   changes since the previous release, player-visible limitations and any rollout requirements.
   Update the [README](../../../README.md) where behavior changed. Use only synthetic data in
   public screenshots. For notes only, stop after drafting the requested text.
3. **Validate.** Follow [verify](../verify/SKILL.md). Review the final diff and confirm any
   required database migrations are already applied before rollout. Only apply hosted changes
   when explicitly authorized; follow [add-migration](../add-migration/SKILL.md) if needed.
   Report failed checks and stop before publishing. End preparation here unless publication
   was requested.
4. **Confirm production.** Follow the authorized Git workflow. Stage only reviewed release
   files, commit with required trailers and push only when authorized. If using a PR, wait
   for the actual merge. Verify the full release SHA on `origin/main`, the package version
   at that commit, a successful `CI` / `check` run for that SHA including the Linux build,
   and the Vercel production domain pointing to that same deployment. A ready preview or
   a build pending promotion is not production. Check the public sign-in page without
   creating accounts or series.
5. **Publish.** Recheck local and remote tags and GitHub releases, including drafts. For a
   fresh release, create an annotated tag at the verified SHA with
   `git tag -a vX.Y.Z SHA -m "PokeDrafter vX.Y.Z"` and push just that tag with
   `git push origin refs/tags/vX.Y.Z:refs/tags/vX.Y.Z`. Verify its peeled commit on GitHub.
   Write only that version's changelog body to a UTF-8 session file. Run
   `gh release create vX.Y.Z --repo OWNER/REPO --verify-tag --title "PokeDrafter vX.Y.Z" --notes-file FILE`.
   Never publish to npm. On interruption, inspect the remote tag and release before retrying;
   resume only missing steps that match the approved version and SHA. Never force-push.
6. **Read back.** Verify the release URL, version, notes, intended draft/prerelease state,
   tag commit and working tree. Report what shipped and any remaining blockers separately.
