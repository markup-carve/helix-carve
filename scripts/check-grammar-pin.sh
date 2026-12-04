#!/usr/bin/env sh
# Compare the languages.toml grammar pin against the newest grammar release.
#
# Called from the scheduled drift job, which opens a re-vendor pull request
# when the pin is behind instead of failing pull requests.
#
# Usage: check-grammar-pin.sh <tree-sitter-carve checkout> [rev override]
set -eu

grammar_dir="${1:?usage: check-grammar-pin.sh <grammar checkout> [rev]}"
rev="${2:-}"

if [ -z "${rev}" ]; then
  rev="$(grep -oE 'tree-sitter-carve[^0-9a-f]*rev *= *"[0-9a-f]{40}"' languages.toml | grep -oE '[0-9a-f]{40}' | head -1)"
fi

if [ -z "${rev}" ]; then
  echo "::error::languages.toml: the [[grammar]] source has no 40-hex rev"
  exit 1
fi

if ! git -C "${grammar_dir}" cat-file -e "${rev}^{commit}" 2>/dev/null; then
  echo "::error::the grammar pins ${rev}, which is not a commit in markup-carve/tree-sitter-carve"
  exit 1
fi

if ! git -C "${grammar_dir}" merge-base --is-ancestor "${rev}" origin/main; then
  echo "::error::grammar ${rev} is not on main, so the pin came from an unmerged or rewritten branch"
  exit 1
fi

release_tag="$(git -C "${grammar_dir}" tag --sort=-v:refname | head -1)"
if [ -z "${release_tag}" ]; then
  echo "::error::tree-sitter-carve has no release tag"
  exit 1
fi
release_rev="$(git -C "${grammar_dir}" rev-parse "refs/tags/${release_tag}^{commit}")"
behind="$(git -C "${grammar_dir}" rev-list --count "${rev}..${release_rev}")"
echo "grammar pin: ${rev} ($(git -C "${grammar_dir}" log -1 --format=%s "${rev}"))"
echo "tree-sitter-carve release ${release_tag} is ${behind} commit(s) ahead"

# The drift job re-vendors instead of failing, so it asks for the numbers.
# The pull-request gate leaves PIN_REPORT unset and still fails when behind.
if [ -n "${PIN_REPORT:-}" ]; then
  {
    echo "rev=${rev}"
    echo "behind=${behind}"
    echo "head=${release_rev}"
  } >> "${PIN_REPORT}"
  exit 0
fi

if [ "${rev}" != "${release_rev}" ]; then
  echo "::error::the grammar pin ${rev} differs from tree-sitter-carve release ${release_tag} at ${release_rev}; re-vendor the grammar"
  exit 1
fi
