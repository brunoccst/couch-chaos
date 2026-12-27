#!/usr/bin/env bash
# Usage: publish.sh <android build number> <apk>
# Puts a tested build from main on the repository's front page: a normal release, marked Latest,
# with the APK and whatever desktop builds of the same commit passed. Run by android.yml, after
# the Android tests. See docs/updates.md.
set -euo pipefail
number=$1
apk=$2
repo=$GITHUB_REPOSITORY

# The result of a job of the Checks workflow for this commit, or nothing while it has none.
result() {
  gh api "repos/$repo/commits/$GITHUB_SHA/check-runs?per_page=100" \
    --jq "[.check_runs[] | select(.name == \"$1\")] | sort_by(.started_at) | last | .conclusion // empty"
}

# Only what passed its checks is published. These run beside the Android tests.
for job in "checks (ubuntu-latest)" "checks (windows-latest)" browser-tests windows-app linux-app; do
  for _ in $(seq 60); do
    state=$(result "$job")
    [ -n "$state" ] && break
    sleep 30
  done
  if [ "$state" != success ]; then
    echo "::error::Not released, because $job did not pass (${state:-no result})."
    exit 1
  fi
done

files=files
mkdir -p "$files"
cp "$apk" "$files/CouchChaos-0.1.$number-android.apk"
checks=$(gh api "repos/$repo/actions/workflows/checks.yml/runs?head_sha=$GITHUB_SHA&event=push" \
  --jq '.workflow_runs[0].id')
gh run download "$checks" --repo "$repo" --name couch-chaos-windows --dir "$files"
gh run download "$checks" --repo "$repo" --name couch-chaos-linux --dir "$files"
# Mac runners can take hours to come, so their build is added only if it is ready.
if [ "$(result mac-app)" = success ]; then
  gh run download "$checks" --repo "$repo" --name couch-chaos-mac --dir "$files"
fi

# A run for an older commit can finish last. It must not take Latest back.
latest=true
previous=$(gh api "repos/$repo/releases/latest" --jq .tag_name 2>/dev/null) || previous=
if [ -n "$previous" ]; then
  status=$(gh api "repos/$repo/compare/$previous...$GITHUB_SHA" --jq .status)
  [ "$status" = behind ] && latest=false
fi

cat > notes.md <<NOTES
A party game for 3 to 8 players on the same Wi-Fi, in English, German and Brazilian Portuguese.

**Built automatically.** It passed its tests on Android emulators (Android 10, 12, 14 and 15) and on Windows and Linux. It has not been tried on real devices.

- **Android tablet or TV box** (Android 10 or later): download the \`.apk\` and open it. Uninstall any earlier test build that was signed differently first.
- **Windows:** the \`Setup\` file installs, the \`Portable\` file runs without installing.
- **Linux and Steam Deck:** the \`AppImage\`, or the \`tar.gz\`.
- **macOS** (Apple chip), when listed: the \`.dmg\`.

An installed app looks for updates by itself.
NOTES

gh release create "android-$number" "$files"/* --repo "$repo" --target "$GITHUB_SHA" \
  --title "Couch Chaos 0.1.$number" --notes-file notes.md --latest="$latest"
