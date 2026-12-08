#!/usr/bin/env bash
# Adds /socket.io/* → api to the helpdesk manifest and installs ONLY helpdesk's
# regenerated gateway route. Other products' route files are not touched: a full
# gateway-reload.sh would also apply pending commerce and easybook changes.
set -euo pipefail
. /etc/we360/platform.env
M="$WE360_PLATFORM_DIR/product-manifests/helpdesk.yaml"
LIVE=/srv/workeasy360/gateway/routes/helpdesk.caddy
EXPECT=51725a45c6007a6df73e28fcd98840ae7ed7dd011d6dc0c1ef110a829f3ba960   # manifest as inspected
TS=$(date -u +%Y%m%dT%H%M%SZ)

[ "$(sha256sum "$M" | cut -d' ' -f1)" = "$EXPECT" ] || { echo "helpdesk.yaml changed since inspection; stopping"; exit 1; }
cp -p "$M" "$M.bak-$TS"
cp -p "$LIVE" "$LIVE.bak-$TS"
echo "backups: $M.bak-$TS  $LIVE.bak-$TS"

python3 - "$M" <<'PY'
import sys
p = sys.argv[1]; s = open(p, encoding="utf-8").read()
api = "  - host: help.workeasy360.com\n    path: /api/*\n    service: api\n    port: 4000\n"
rt  = "  - host: help.workeasy360.com\n    path: /socket.io/*\n    service: api\n    port: 4000\n"
assert s.count(api) == 1 and rt not in s, "unexpected routes block"
open(p, "w", encoding="utf-8").write(s.replace(api, api + rt, 1))
PY

restore() { cp -p "$M.bak-$TS" "$M"; cp -p "$LIVE.bak-$TS" "$LIVE"; echo "restored both backups"; }
python3 "$WE360_PLATFORM_DIR/scripts/render-project.py" validate --strict "$M" || { restore; exit 1; }

T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
python3 "$WE360_PLATFORM_DIR/scripts/render-project.py" gateway --manifests-dir "$WE360_PLATFORM_DIR/product-manifests" --out-dir "$T" --host "$WE360_HOST_ID" >/dev/null
echo "--- helpdesk.caddy change ---"; diff -u "$LIVE" "$T/routes/helpdesk.caddy" || true
install -m 644 "$T/routes/helpdesk.caddy" "$LIVE"

docker exec we-gateway-caddy-1 caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null \
  || { restore; echo "caddy validate failed; nothing reloaded"; exit 1; }
docker exec we-gateway-caddy-1 caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
echo "reloaded"
