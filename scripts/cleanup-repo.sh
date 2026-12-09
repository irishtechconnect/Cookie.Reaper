#!/usr/bin/env bash
# Cookie Reaper repo cleanup. SAFE BY DEFAULT:
#   * dry-run unless you pass --apply
#   * nothing is deleted: clutter is MOVED to an archive folder OUTSIDE the repo
#   * never touches .git, source files, LICENSE or README
#
#   ./cleanup-repo.sh                      # preview
#   ./cleanup-repo.sh --apply              # do it
#   ./cleanup-repo.sh --repo /path/to/repo # repo location (default: current directory)
set -euo pipefail
APPLY=0; REPO="$PWD"
while [[ $# -gt 0 ]]; do case "$1" in --apply) APPLY=1;; --repo) REPO="$2"; shift;; *) echo "unknown arg $1"; exit 2;; esac; shift; done
cd "$REPO"
[[ -d .git ]] || { echo "Not a git repo: $REPO  (use --repo /path/to/Cookie.Reaper)"; exit 1; }
git remote get-url origin 2>/dev/null | grep -qi 'cookie.reaper' || { echo "origin is not a Cookie.Reaper remote; refusing."; exit 1; }

STAMP="$(date +%Y%m%d-%H%M%S)"
ARCHIVE="$(dirname "$REPO")/Cookie.Reaper-ARCHIVE-$STAMP"
KEEP_MEDIA=("Cookie.Reaper.jpeg" "BBC.Consent.Wall.png" "Cookie.Reaper.Ex.UI.png" "Cookie.Reaper.Scan.png" "Cookie.Reaper.Kill-Switch.png")

moves=(); relocate=()
for d in .cookie-reaper-backup-*; do [[ -e "$d" ]] && moves+=("$d"); done
if [[ -d Releases.Versions ]]; then moves+=("Releases.Versions"); fi
if [[ -d Media ]]; then
  while IFS= read -r -d '' f; do
    base="$(basename "$f")"; keep=0
    for k in "${KEEP_MEDIA[@]}"; do [[ "$base" == "$k" ]] && keep=1; done
    if (( keep )); then relocate+=("$f"); else moves+=("$f"); fi
  done < <(find Media -maxdepth 1 -type f -print0)
fi
while IFS= read -r -d '' f; do moves+=("${f#./}"); done < <(find . -maxdepth 1 -type f \( -name '*.zip' -o -name '*.bak' -o -name 'cookie-reaper-*-update*.sh' \) -print0)

echo "Repo:    $REPO"; echo "Archive: $ARCHIVE"; echo
if ((${#moves[@]}==0)); then echo "Nothing to clean."; else
  echo "Will MOVE ${#moves[@]} item(s) out of the repo:"; for m in "${moves[@]}"; do printf '  - %s  (%s)\n' "$m" "$(du -sh "$m" | cut -f1)"; done; fi
if ((${#relocate[@]})); then echo; echo "Will RELOCATE ${#relocate[@]} screenshot(s) to docs/media/ (Media/ is gitignored):"; for r in "${relocate[@]}"; do echo "  - $r"; done; fi
echo
if (( APPLY )); then
  if ((${#moves[@]})); then mkdir -p "$ARCHIVE"
    for m in "${moves[@]}"; do mkdir -p "$ARCHIVE/$(dirname "$m")"; mv "$m" "$ARCHIVE/$m"; done
    echo "Moved. Restore anything with:  mv \"$ARCHIVE/<path>\" \"$REPO/<path>\""; fi
  if ((${#relocate[@]})); then mkdir -p docs/media; for r in "${relocate[@]}"; do mv "$r" docs/media/; done; rmdir Media 2>/dev/null || true; echo "Screenshots now in docs/media/"; fi
elif (( ! APPLY )); then echo ">> DRY RUN. Nothing changed. Re-run with --apply to perform the moves."; fi

echo; echo "---- pre-push safety report ----"
big="$(git ls-files -z | xargs -0 -r du -k 2>/dev/null | awk '$1>1024{print "  >1MB tracked: "$2" ("$1" KB)"}')"
echo "${big:-  no tracked file over 1 MB}"
git ls-files | grep -Ei 'backup|Releases\.Versions|\.mp4$|\.zip$|\.env|\.pem$|\.key$' | sed 's/^/  RISKY tracked file: /' || true
if git grep -InE 'ghp_[A-Za-z0-9]{30,}|github_pat_|AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY' -- . >/dev/null 2>&1; then echo "  !! possible secret in tracked files: run: git grep -nE 'ghp_|github_pat_|AKIA|PRIVATE KEY'"; else echo "  no obvious secrets in tracked files"; fi
echo; echo "git status:"; git status --short | sed 's/^/  /'
echo; echo "Next: copy the new project files over, then  git add -A && git status  (review!)  &&  git commit && git push"
