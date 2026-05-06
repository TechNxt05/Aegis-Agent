# Changesets

Use Changesets to manage semver bumps and changelogs.

## Create a release note

```bash
npm run changeset
```

## Apply pending version bumps

```bash
npm run version-packages
```

## Publish from CI

Publishing is handled by the GitHub Actions release workflow via `changesets/action`.
