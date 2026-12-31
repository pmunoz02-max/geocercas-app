#!/bin/bash
set -euo pipefail
mkdir -p "$HOME/.cache"
base=$(mktemp -d "$HOME/.cache/geofield-gps-native.XXXXXX")
printf '%s\n' "$base" > /mnt/c/dev/geofield-evolution-preview/outputs/GPS_NATIVE_WSL_PATH.txt
mkdir -p "$base/apt/lists/partial" "$base/apt/archives/partial" "$base/root"
curl --fail --max-time 30 -sS https://www.postgresql.org/media/keys/ACCC4CF8.asc -o "$base/pgdg.asc"
fingerprint=$(gpg --show-keys --with-colons "$base/pgdg.asc" 2>/dev/null | awk -F: '$1=="fpr" {print $10;exit}')
test "$fingerprint" = B97B0AFCAA1A47F044F244A07FCC7D46ACCC4CF8
cat > "$base/apt/sources.list" <<EOF
deb [signed-by=/usr/share/keyrings/ubuntu-archive-keyring.gpg] http://archive.ubuntu.com/ubuntu noble main universe
deb [signed-by=/usr/share/keyrings/ubuntu-archive-keyring.gpg] http://archive.ubuntu.com/ubuntu noble-updates main universe
deb [signed-by=/usr/share/keyrings/ubuntu-archive-keyring.gpg] http://security.ubuntu.com/ubuntu noble-security main universe
deb [signed-by=$base/pgdg.asc] https://apt.postgresql.org/pub/repos/apt noble-pgdg main
EOF
opts=(-o Dir::Etc::sourcelist="$base/apt/sources.list" -o Dir::Etc::sourceparts=- -o Dir::State="$base/apt" -o Dir::State::status=/var/lib/dpkg/status -o Dir::State::lists="$base/apt/lists" -o Dir::Cache="$base/apt" -o Dir::Cache::archives="$base/apt/archives" -o Debug::NoLocking=1 -o APT::Sandbox::User="$(id -un)" -o Dir::Log="$base/apt")
apt-get "${opts[@]}" update > "$base/apt-update.log" 2>&1
apt-get "${opts[@]}" -y --download-only --no-install-recommends install postgresql-17 postgresql-client-17 postgresql-17-postgis-3 postgresql-17-postgis-3-scripts > "$base/apt-download.log" 2>&1
for f in "$base"/apt/archives/*.deb; do dpkg-deb -x "$f" "$base/root"; done
export LD_LIBRARY_PATH="$base/root/usr/lib/x86_64-linux-gnu:$base/root/lib/x86_64-linux-gnu"
"$base/root/usr/lib/postgresql/17/bin/postgres" --version
printf 'PACKAGES_EXTRACTED=%s\n' "$base"
