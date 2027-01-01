#!/usr/bin/env bash
# The programs that the gate needs and that aren't npm packages. Versions come from build/stack.json, and each file is compared with its checksum.
#   tools/ci/programs.sh <folder>
set -euo pipefail
into="$1"
mkdir -p "$into"
version() { node -p "require('./build/stack.json').programs['$1']"; }
get() { # <address> <checksum> <name of the program inside>
  local box
  box="$(mktemp -d)"
  curl -fsSL --retry 3 -o "$box/it.tar.gz" "$1"
  echo "$2  $box/it.tar.gz" | sha256sum --check --quiet
  tar -xzf "$box/it.tar.gz" -C "$box"
  find "$box" -type f -name "$3" -exec install -m 755 {} "$into/$3" \;
  test -x "$into/$3"
}
get "https://github.com/gitleaks/gitleaks/releases/download/v$(version gitleaks)/gitleaks_$(version gitleaks)_linux_x64.tar.gz" \
  551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb gitleaks
get "https://github.com/EmbarkStudios/cargo-deny/releases/download/$(version cargo-deny)/cargo-deny-$(version cargo-deny)-x86_64-unknown-linux-musl.tar.gz" \
  f035cdae94653ba549241b4ef9e442b35649e9f7f5c1ee462381571763a9ff8c cargo-deny
get "https://github.com/Boshen/cargo-shear/releases/download/v$(version cargo-shear)/cargo-shear-x86_64-unknown-linux-gnu.tar.gz" \
  282df08ba38e7fb2156d4e40bfd70bb9269c9c0563431d7865594ffcd422bb91 cargo-shear
