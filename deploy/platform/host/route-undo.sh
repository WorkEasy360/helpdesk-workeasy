#!/usr/bin/env bash
# Puts back the two files route-apply.sh changed (newest backups) and reloads the gateway.
set -euo pipefail
. /etc/we360/platform.env
M="$WE360_PLATFORM_DIR/product-manifests/helpdesk.yaml"; LIVE=/srv/workeasy360/gateway/routes/helpdesk.caddy
mb=$(ls -1t "$M".bak-* | head -1); lb=$(ls -1t "$LIVE".bak-* | head -1)
cp -p "$mb" "$M"; cp -p "$lb" "$LIVE"
docker exec we-gateway-caddy-1 caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null
docker exec we-gateway-caddy-1 caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
echo "restored $mb and $lb"
