#!/usr/bin/env bash
# Places real orders through the running system and checks that each one gets the right status.
# Start the system first: docker compose up --build -d
set -euo pipefail

BASE_URL="${1:-http://localhost:8080}"

wait_for_site() {
  for _ in $(seq 1 60); do
    if curl -sf "$BASE_URL/api/orders" >/dev/null && curl -sf "$BASE_URL/api/products" >/dev/null; then return; fi
    sleep 2
  done
  echo "FAIL: $BASE_URL did not start in time"; exit 1
}

# place_order <product> <quantity> <expected status>
place_order() {
  local id status
  id=$(curl -sf -X POST "$BASE_URL/api/orders" -H 'Content-Type: application/json' \
    -d "{\"customerName\":\"Smoke test\",\"productId\":\"$1\",\"quantity\":$2}" |
    sed -E 's/.*"id":"([^"]+)".*/\1/')
  for _ in $(seq 1 60); do
    status=$(curl -sf "$BASE_URL/api/orders/$id" | sed -E 's/.*"status":"([^"]+)".*/\1/')
    if [ "$status" != "Pending" ]; then break; fi
    sleep 1
  done
  if [ "$status" != "$3" ]; then echo "FAIL: $2 x $1 is $status, expected $3"; exit 1; fi
  echo "OK: $2 x $1 is $status"
}

wait_for_site
place_order mouse 1 Confirmed
place_order monitor 100 Rejected
place_order no-such-product 1 Rejected
echo "All checks passed"
