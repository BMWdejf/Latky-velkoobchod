# 7. Releases without published artifacts

Date: 2026-12-13

## Status

Accepted

Amends [6. Monorepo Build Release Strategy Update](0006-monorepo-build-release-strategy-update.md)

## Context

Production is deployed by Render and Vercel directly from `master`. Nothing consumes the Docker images that were built on every release tag, and all packages are private, so nothing is published to npm. Pushing the release over SSH required a deploy key that the repository does not have.

## Decision

- Keep `nx release` on every push to `master` for versions, tags, changelogs and GitHub releases.
- Push the release with the workflow's `GITHUB_TOKEN` instead of a deploy key.
- Remove the tag-triggered publishing pipeline for Docker images and npm packages.
- When a project has no release tag yet, take the version from its `package.json` and build the changelog from the first commit.

## Consequences

- No secrets need to be configured for releases.
- The release commit lands on `master` only, so `dev` is behind it until `master` is merged back.
- If `master` gets branch protection, the workflow needs permission to push to it.
- Tags pushed with `GITHUB_TOKEN` do not trigger other workflows. Publishing artifacts again needs a different token or a step in the release workflow.
