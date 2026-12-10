#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
b="$(realpath "${1:?Provide the Chromium headless shell executable}")"
d="$(mktemp -d)"
trap 'rm -rf "$d"' EXIT
cp src/main/assets/* "$d/"
python3 - "$d" <<'PY'
from pathlib import Path
from sys import argv
p=Path(argv[1])/'index.html'
p.write_text(p.read_text().replace('</body>', '<script>'+Path('tests/browser-smoke.js').read_text()+'</script><script>'+Path('tests/camera-layout.js').read_text()+'</script></body>'))
PY
for size in 360,700 430,880 1024,900; do
 "$b" --no-sandbox --disable-dev-shm-usage --disable-background-networking --user-data-dir="$d/profile-${size}" --window-size="$size" --virtual-time-budget=190 --dump-dom "file://$d/index.html" > "$d/result" 2>/dev/null
 grep -o 'data-smoke="[^"]*"' "$d/result"
 grep -o 'data-camera="[^"]*"' "$d/result"
 grep -q 'data-camera="pass ' "$d/result"
 grep -q 'data-smoke="pass ' "$d/result"
done
node tests/touch-layout.cjs "$b" "$PWD/src/main/assets/index.html"
