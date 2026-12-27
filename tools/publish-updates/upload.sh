#!/usr/bin/env bash
# Usage: upload.sh <folder> <list file> [<list file> ...]
# Puts a folder's files into the `updates` release, and drops builds of the app that are too old.
set -euo pipefail
folder=$1
shift

gh release view updates >/dev/null 2>&1 ||
  gh release create updates --target "$GITHUB_SHA" --prerelease \
    --title "Updates" --notes "What installed apps download. Not for installing by hand." ||
  # Another workflow may have made it just now.
  gh release view updates >/dev/null

# The lists last, so that they never name a file that is not there yet.
lists=()
for list in "$@"; do lists+=("$folder/$list"); done
for file in "$folder"/*; do
  [[ $file == *.json ]] || gh release upload updates "$file" --clobber
done
for list in "${lists[@]}"; do gh release upload updates "$list" --clobber; done

# Of each kind of build, the newest three stay, for whoever is downloading right now.
for kind in '^couch-chaos-[0-9]+\\.apk$' '^CouchChaos-Setup-' '\\.AppImage$'; do
  gh release view updates --json assets \
    --jq ".assets | map(select(.name | test(\"$kind\"))) | sort_by(.createdAt) | reverse | .[3:] | .[].name" |
    while read -r name; do gh release delete-asset updates "$name" --yes; done
done
