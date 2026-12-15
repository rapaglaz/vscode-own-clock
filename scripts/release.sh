#!/usr/bin/env bash
#
# Prepares a release on an up-to-date main: sets the version in package.json, prepends the changes
# to CHANGELOG.md with git-cliff on the branch chore/release-vX.Y.Z, commits it, pushes the branch
# and opens a pull request. Without a version, git-cliff computes it (cliff.toml, [bump]).
#
# The merge of that pull request starts the Release workflow, which creates the tag and the
# GitHub Release and publishes the extension to the Marketplace.
#
# Usage: bash scripts/release.sh prepare [vX.Y.Z]
#        (or `mise run release:prepare [vX.Y.Z]`)

set -euo pipefail

# An empty CDPATH keeps cd from searching it and printing the directory.
CDPATH='' cd -- "$(dirname "${BASH_SOURCE[0]}")/.."

fail() {
    echo "$1" >&2
    exit 1
}

# A release starts from main without local changes and at the same commit as origin/main.
require_current_main() {
    [[ "$(git branch --show-current)" == main ]] || fail "Run this on main."
    [[ -z "$(git status --porcelain)" ]] || fail "The working tree has changes; commit or stash them first."
    git fetch --quiet --tags origin
    [[ "$(git rev-parse HEAD)" == "$(git rev-parse origin/main)" ]] ||
        fail "main differs from origin/main; run git pull --ff-only first."
}

require_new_tag() { # <version>
    [[ "$1" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "Expected a version like v0.1.0, got: $1"
    if git rev-parse -q --verify "refs/tags/$1" >/dev/null; then
        fail "The tag $1 exists already."
    fi
}

prepare() { # [version]
    require_current_main
    # A separate assignment, because "local" hides the exit code of the command substitution.
    local version="${1:-}"
    if [[ -z "$version" ]]; then
        version="$(git cliff --bumped-version 2>/dev/null)" ||
            fail "git-cliff could not compute the next version; run mise run changelog:preview for details."
    fi
    # git-cliff returns the latest tag when no commit since then raises the version.
    # Before the first release there is no tag, so the comparison uses an empty string.
    local latest_tag
    latest_tag="$(git describe --tags --abbrev=0 2>/dev/null || true)"
    if [[ -z "${1:-}" && -n "$latest_tag" && "$version" == "$latest_tag" ]]; then
        fail "No releasable commits since $version."
    fi
    require_new_tag "$version"
    local branch="chore/release-$version"

    git switch --quiet -c "$branch"
    pnpm version "${version#v}" --no-git-tag-version --no-git-checks >/dev/null
    git cliff --unreleased --tag "$version" --prepend CHANGELOG.md 2>/dev/null
    git add CHANGELOG.md package.json
    git commit -S -m "chore(release): $version"
    git push --quiet -u origin "$branch"
    gh pr create --base main --head "$branch" --title "chore(release): $version" \
        --body "This PR sets the version to $version and adds its changes to CHANGELOG.md. The merge creates the tag and the GitHub Release and publishes the extension to the Marketplace."

    echo "Merge the pull request after CI is green. The merge publishes $version."
}

case "${1:-}" in
    prepare) prepare "${2:-}" ;;
    *) fail "Usage: bash scripts/release.sh prepare [vX.Y.Z]" ;;
esac
