#!/usr/bin/env bash
# Builds today's fork as a straight line: Silo's main, then the commits of each
# branch in .github/fork-branches.txt replayed on top, in order. No merge
# commits, so main is always Silo plus exactly the fork's own commits.
#
# The workflow then force-pushes main to this build, but only while main is
# still the previous build (anything pushed to main by hand stops the run).
#
# A listed branch with a <branch>-rebased copy on origin is moved onto that
# copy first (step 0), which is how a conflicting branch gets fixed without a
# force-push by hand.
#
# A conflict only in generated API files (GENERATED below) does not stop the
# build: the fork's side is taken while replaying, and once every branch is
# replayed the files are regenerated from the combined code and committed.
# This needs Go and pnpm on PATH, and installs libvips when it is missing.
#
# Exit codes: 0 built (or nothing changed), 2 conflict, 3 main changed by hand,
# 1 anything else.
#
# Env: DRY_RUN=1 skips every push. UPSTREAM_URL overrides Silo's repo.
# UPSTREAM_REF pins upstream to a commit instead of fetching (for testing).
# Outputs go to $GITHUB_OUTPUT when set.
set -euo pipefail

UPSTREAM_URL=${UPSTREAM_URL:-https://github.com/Silo-Server/silo-server.git}
LIST=${FORK_BRANCHES_FILE:-.github/fork-branches.txt}
DRY_RUN=${DRY_RUN:-0}
OUT=${GITHUB_OUTPUT:-/dev/null}

out() { echo "$1=$2" >>"$OUT"; }
push() {
  if [[ $DRY_RUN == 1 ]]; then echo "dry run: skip git push $*"; else git push "$@"; fi
}

mapfile -t BRANCHES < <(sed -e 's/#.*//' -e 's/[[:space:]]//g' "$LIST" | grep -v '^$')
[[ ${#BRANCHES[@]} -gt 0 ]] || { echo "no branches in $LIST" >&2; exit 1; }

git fetch --quiet --prune origin '+refs/heads/*:refs/remotes/origin/*'
for b in "${BRANCHES[@]}"; do
  git rev-parse --verify --quiet "origin/$b^{commit}" >/dev/null \
    || { echo "listed branch origin/$b does not exist" >&2; exit 1; }
done

# 0. Adopt fixed branches. A listed branch that no longer replays onto Silo is
# rebased and pushed as <branch>-rebased (a plain push, by hand or by Claude's
# scheduled task); the build moves the branch onto it here, before anything is
# replayed, and deletes the copy, so nobody has to force-push. A copy with
# merge commits is ignored: the replay below would refuse it anyway.
for b in "${BRANCHES[@]}"; do
  r="origin/$b-rebased"
  git rev-parse --verify --quiet "$r^{commit}" >/dev/null || continue
  base=$(git merge-base origin/upstream "$r" 2>/dev/null || git merge-base "origin/$b" "$r")
  if [[ -n $(git rev-list --merges "$base..$r") ]]; then
    echo "$b-rebased has merge commits; ignoring it" >&2
    continue
  fi
  new=$(git rev-parse "$r")
  old_tip=$(git rev-parse "origin/$b")
  echo "adopting $b-rebased ($new) as $b (was $old_tip)"
  push --force-with-lease="refs/heads/$b:$old_tip" origin "$new:refs/heads/$b"
  push origin --delete "$b-rebased"
  git update-ref "refs/remotes/origin/$b" "$new"
done

# 1. Mirror Silo's main onto the upstream branch, fast-forward only.
if [[ -n ${UPSTREAM_REF:-} ]]; then
  UP=$(git rev-parse "$UPSTREAM_REF^{commit}")
else
  git fetch --quiet "$UPSTREAM_URL" main
  UP=$(git rev-parse FETCH_HEAD)
fi
if git rev-parse --verify --quiet origin/upstream >/dev/null; then
  git merge-base --is-ancestor origin/upstream "$UP" \
    || { echo "origin/upstream is not an ancestor of Silo main $UP; refusing to rewrite it" >&2; exit 1; }
fi
[[ $(git rev-parse -q --verify origin/upstream || true) == "$UP" ]] || push origin "$UP:refs/heads/upstream"
out upstream "$UP"

# 2. main is replaced below, so it must still be the last build. A commit
# pushed to main by hand would be lost: stop and name it instead.
MAIN=$(git rev-parse origin/main)
out main_before "$MAIN"
LAST=$(git for-each-ref --sort=-committerdate --count=1 --format='%(refname)' refs/remotes/origin/build/)
if [[ -n $LAST && $(git rev-parse "$LAST") != "$MAIN" ]]; then
  {
    echo "main is not the last build (${LAST#refs/remotes/origin/}). Commits on main that it lacks:"
    git log --format='%h %s' "$LAST..$MAIN"
    echo "Move them onto a fork branch, or reset main to the last build, then rerun."
  } >&2
  out failure diverged
  exit 3
fi

# 3. Pick a fresh build/<date> name (14, 14b, 14c, ...).
DAY=$(date -u +%Y-%m-%d)
BUILD="build/$DAY"
for s in {b..z}; do
  git rev-parse --verify --quiet "origin/$BUILD" >/dev/null || break
  BUILD="build/$DAY$s"
done
if git rev-parse --verify --quiet "origin/$BUILD" >/dev/null; then
  echo "every build/$DAY name up to z is taken; delete some of today's build branches" >&2
  exit 1
fi
out branch "$BUILD"

# 4. Replay each branch's own commits on top of Silo. A commit whose change
# Silo already has comes out empty and is dropped. A conflict only in
# generated files takes the fork's side; step 5 regenerates them.
GENERATED=(
  contracts/api/v2/openapi.json
  contracts/api/v2/route-inventory.json
  web/src/api/v2/schema.ts
  web/src/api/v2/operations.ts
)
REGEN=0
only_generated() {
  local f g ok
  for f in $1; do
    ok=0
    for g in "${GENERATED[@]}"; do [[ $f == "$g" ]] && ok=1; done
    [[ $ok == 1 ]] || return 1
  done
}
fail_conflict() {
  local b=$1 files=$2
  git cherry-pick --abort 2>/dev/null || true
  {
    echo "conflict replaying $b onto $BUILD (upstream $UP):"
    echo "$files"
  } >&2
  out failure conflict
  out conflict_branch "$b"
  { echo "conflict_files<<EOF"; echo "$files"; echo "EOF"; } >>"$OUT"
  exit 2
}
git switch --quiet --force-create "$BUILD" "$UP"
for b in "${BRANCHES[@]}"; do
  base=$(git merge-base "$UP" "origin/$b")
  if [[ -n $(git rev-list --merges "$base..origin/$b") ]]; then
    echo "$b has merge commits; rebase it onto upstream so it holds only its own commits" >&2
    out failure conflict
    out conflict_branch "$b"
    exit 2
  fi
  for c in $(git rev-list --reverse "$base..origin/$b"); do
    if ! git cherry-pick --allow-empty "$c" >/dev/null 2>&1; then
      FILES=$(git diff --name-only --diff-filter=U)
      if [[ -n $FILES ]] && only_generated "$FILES"; then
        echo "$b: $(git log -1 --format='%h %s' "$c") conflicts only in generated files; regenerating them after the replay:"
        echo "$FILES"
        # shellcheck disable=SC2086 # one path per line, none with spaces
        git checkout --theirs -- $FILES
        # shellcheck disable=SC2086
        git add -- $FILES
        REGEN=1
        # An empty result means the fork's side matched; drop it like below.
        GIT_EDITOR=true git cherry-pick --continue >/dev/null 2>&1 \
          || git cherry-pick --skip >/dev/null 2>&1 \
          || fail_conflict "$b" "(cherry-pick of $c failed after taking generated files)"
        continue
      fi
      [[ -n $FILES ]] && fail_conflict "$b" "$FILES"
      # Nothing to commit: Silo already has this change.
      git cherry-pick --skip >/dev/null 2>&1 || fail_conflict "$b" "(cherry-pick of $c failed)"
    fi
  done
done

# 5. Regenerate the generated API files when a conflict in them was resolved
# blindly above, so they match the combined code again.
if [[ $REGEN == 1 ]]; then
  echo "regenerating API contract files"
  # The Go build links libvips, which GitHub's runners do not ship.
  if ! pkg-config --exists vips 2>/dev/null && command -v apt-get >/dev/null; then
    # A third-party source on the runner can fail the update; Ubuntu's own
    # lists still refresh, so install regardless.
    sudo apt-get update -qq || true
    sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq libvips-dev >/dev/null
  fi
  mkdir -p web/dist && touch web/dist/.keep # the Go build embeds web/dist
  if ! { go run ./cmd/apiv2-openapi -out contracts/api/v2/openapi.json \
    && go run ./cmd/route-inventory -out contracts/api/v2/route-inventory.json \
    && (cd web && pnpm install --frozen-lockfile --ignore-scripts --silent && pnpm run --silent generate:apiv2); }; then
    out failure conflict
    out conflict_branch "(generated files)"
    { echo "conflict_files<<EOF"; printf '%s\n' "${GENERATED[@]}"; echo "EOF"; } >>"$OUT"
    echo "generated files conflicted and regenerating them failed" >&2
    exit 2
  fi
  git add -- "${GENERATED[@]}"
  if ! git diff --cached --quiet; then
    git commit --quiet -m "build: regenerate the API contract" \
      -m "Generated files conflicted while replaying the fork branches; these are regenerated from the combined code."
  fi
fi

# 6. Name the build. GitHub titles the image run after main's newest commit,
# which would otherwise be whichever fork commit was replayed last. Empty, so
# the tree (and the "nothing to ship" check below) is unchanged.
git commit --quiet --allow-empty \
  -m "build: NeilFlix $DAY on Silo ${UP:0:8}" \
  -m "Silo $UP plus the fork's own commits from: ${BRANCHES[*]}"

SHA=$(git rev-parse HEAD)
out sha "$SHA"
echo "$BUILD: $(($(git rev-list --count "$UP..$SHA") - 1)) fork commits on Silo $UP"
if [[ $(git rev-parse "HEAD^{tree}") == $(git rev-parse "$MAIN^{tree}") ]] \
  && git merge-base --is-ancestor "$UP" "$MAIN" \
  && [[ -z $(git rev-list --merges "$UP..$MAIN") ]]; then
  echo "build matches main; nothing to ship"
  out changed false
  exit 0
fi
out changed true
push origin "$SHA:refs/heads/$BUILD"
echo "built $BUILD at $SHA"
