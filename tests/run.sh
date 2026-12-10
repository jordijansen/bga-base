#!/bin/sh
# Runs every tests/*Test.php. Usage: sh tests/run.sh
# BGA runs PHP 8.3+, which allows typed class constants (`const int X`). Older local PHP versions can't parse them,
# so the sources are copied to a temp dir with the constant types removed first.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

cp -R "$ROOT/modules/php" "$TMP/php"
if ! php -r 'exit(PHP_VERSION_ID >= 80300 ? 0 : 1);'; then
    find "$TMP/php" -name '*.php' -exec sed -i.bak -E 's/const (int|string|array|bool|float) /const /' {} \;
fi

status=0
for test in "$ROOT"/tests/*Test.php; do
    echo "== $(basename "$test")"
    MG_PHP_DIR="$TMP/php" php "$test" || status=1
done
exit $status
