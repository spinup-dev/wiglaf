#!/usr/bin/env bash
# Does this machine have what an agent needs? It installs nothing and changes nothing. It only looks, and says what's missing.
#   build/setup.sh            web and server work
#   build/setup.sh rust       also the native programs: F13, D, S09, C06
#   build/setup.sh phone      also the phone: F08, F18, M, P, K35
#   build/setup.sh ci         everything CI needs
set -u
cd "$(dirname "$0")/.."
role="${1:-web}"
missing=0
want() { node -p "const s=require('./build/stack.json'); s.$1" 2>/dev/null; }
good() { printf '  ok       %s\n' "$1"; }
bad()  { printf '  MISSING  %s\n           %s\n' "$1" "$2"; missing=$((missing + 1)); }
has()  { if command -v "$1" >/dev/null 2>&1; then good "$1"; else bad "$1" "$2"; fi; }
# same <name> <what is there> <what stack.json says>: the same first two numbers are enough
same() {
  if [ -z "$2" ]; then bad "$1 $3" "It isn't there."
  elif [ "$(echo "$2" | cut -d. -f1,2)" = "$(echo "$3" | cut -d. -f1,2)" ]; then good "$1 $2"
  else bad "$1 $3" "This machine has $2. Take the version of build/stack.json."; fi
}
first() { "$@" 2>/dev/null | grep -oE '[0-9]+\.[0-9]+(\.[0-9]+)?' | head -1; }

echo "For everyone"
has git "Needed to take a job."
same node "$(first node --version)" "$(want runtimes.node)"
same pnpm "$(first pnpm --version)" "$(want runtimes.pnpm)"
if node build/commits.mjs who 2>/dev/null; then good "git has a person's name"; else bad "a person's name in git" "It's \"$(git config user.name)\" now. No commit may name an AI: set user.name and user.email to the name and address of the person who runs this."; fi
if git ls-remote --exit-code --heads origin main >/dev/null 2>&1; then good "the remote, with main on it"; else bad "the remote" "git can't read main at origin. Nobody can take a job without it."; fi
if [ "$(git rev-parse --git-common-dir 2>/dev/null)" = ".git" ] && [ "$(git worktree list 2>/dev/null | wc -l)" -gt 1 ]; then echo "  note     Others have worktrees of this clone. Stay in your own folder."; fi
if docker info >/dev/null 2>&1; then good "docker, running"; else bad "docker, running" "Postgres in tests, and the compose file, need it."; fi
free_gb=$(df -Pk . | awk 'NR==2 {print int($4 / 1048576)}')
if [ "$free_gb" -ge 15 ]; then good "$free_gb GB of free disk"; else bad "15 GB of free disk" "There are $free_gb GB."; fi
if ls "${PLAYWRIGHT_BROWSERS_PATH:-$HOME/.cache/ms-playwright}" 2>/dev/null | grep -q chromium; then good "Chromium for Playwright"; else bad "Chromium for Playwright" "Every page and picture test needs it."; fi
has gitleaks "The gate looks for secrets with it."

if [ "$role" = rust ] || [ "$role" = ci ]; then
  echo "For the native programs"
  same rustc "$(first rustc --version)" "$(want runtimes.rust)"
  has cargo-clippy "The gate needs clippy."
  has cargo-fmt "The gate needs rustfmt."
  has cargo-deny "It checks licences and known holes."
  has cargo-shear "It finds crates nobody uses."
fi
if [ "$role" = phone ] || [ "$role" = ci ]; then
  echo "For the phone"
  has java "Gradle needs it."
  has adb "It talks to the Android emulator."
  has emulator "The phone's picture check runs in it."
  has maestro "It presses through the phone app in tests."
  if [ -e /dev/kvm ] || [ "$(uname)" = Darwin ]; then good "the emulator can run fast here"; else bad "/dev/kvm" "Without it the emulator is too slow to be of use. Take another machine."; fi
fi
if [ "$missing" -gt 0 ]; then echo; echo "$missing missing. Ask the one who runs this machine, and don't take a job that needs them."; exit 1; fi
echo; echo "All there."
