#!/usr/bin/env bash
# Usage: npm run release [patch|minor|major]   (default: patch)
# Bumps the version, builds signed + notarized DMGs/zips, tags, pushes, and
# publishes a GitHub Release so installed copies auto-update.
set -euo pipefail
cd "$(dirname "$0")/.."

BUMP="${1:-patch}"

[ "$(git branch --show-current)" = "main" ] || { echo "Not on main."; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "Uncommitted changes. Commit or stash first."; exit 1; }
git fetch -q origin
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || { echo "main is not in sync with origin/main. Pull or push first."; exit 1; }

# Notarization needs Apple credentials in the environment (names only checked here).
if [ -z "${APPLE_KEYCHAIN_PROFILE:-}" ] && { [ -z "${APPLE_ID:-}" ] || [ -z "${APPLE_APP_SPECIFIC_PASSWORD:-}" ] || [ -z "${APPLE_TEAM_ID:-}" ]; } && [ -z "${APPLE_API_KEY:-}" ]; then
  echo "Apple notarization credentials not set."
  echo "Set APPLE_KEYCHAIN_PROFILE, or APPLE_ID + APPLE_APP_SPECIFIC_PASSWORD + APPLE_TEAM_ID, or APPLE_API_KEY (+ _ID, _ISSUER)."
  exit 1
fi

npm test
npm version "$BUMP" --no-git-tag-version >/dev/null
VERSION="$(node -p "require('./package.json').version")"
echo "Releasing v$VERSION"

rm -rf dist
npm run dist

git add package.json package-lock.json
git commit -q -m "Release v$VERSION"
git tag "v$VERSION"
git push -q origin main "v$VERSION"

gh release create "v$VERSION" \
  dist/latest-mac.yml \
  dist/*.dmg dist/*.zip dist/*.blockmap \
  --title "Lil Sebastian $VERSION" \
  --generate-notes

echo "Published v$VERSION. Installed copies will see it under Check for Updates."
