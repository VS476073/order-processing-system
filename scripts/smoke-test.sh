#!/usr/bin/env bash
# Places real orders through the running system and checks that each one gets the right status.
# Start the system first: docker compose up --build -d
set -euo pipefail

BASE_URL="${1:-http://localhost:8080}"

wait_for_site() {
  for _ in $(seq 1 60); do
    if curl -sf "$BASE_URL/api/auth/me" >/dev/null && curl -sf "$BASE_URL/api/products" >/dev/null; then return; fi
    sleep 2
  done
  echo "FAIL: $BASE_URL did not start in time"; exit 1
}

# The shop and the back office have their own sign-in cookie. A guest visit gives the first one,
# the super admin of docker-compose.yml the second one.
sign_in() {
  COOKIE=$(cookie_from guest shop '{}')
  COOKIE="$COOKIE; $(cookie_from login staff "{\"email\":\"${ADMIN_EMAIL:-admin@example.com}\",\"password\":\"${ADMIN_PASSWORD:-local-admin}\"}")"
}
cookie_from() {
  curl -sf -D - -o /dev/null -X POST "$BASE_URL/api/auth/$1" -H "X-Area: $2" -H 'Content-Type: application/json' -d "$3" | tr -d '\r' | sed -nE "s/^set-cookie: ($2_session=[^;]+).*/\1/Ip"
}

# send <path> [json]
send() {
  curl -sf -X POST "$BASE_URL/api$1" -H "X-Area: $(area_of "$1")" -H "Cookie: $COOKIE" -H 'Content-Type: application/json' -d "${2:-{\}}"
}

area_of() {
  case "$1" in /admin/*) echo staff ;; *) echo shop ;; esac
}

# expect_status <order id> <status> <what is tested> [path]
expect_status() {
  local status=""
  for _ in $(seq 1 60); do
    status=$(curl -sf "$BASE_URL/api${4:-/orders}/$1" -H "X-Area: $(area_of "${4:-/orders}")" -H "Cookie: $COOKIE" | sed -E 's/"(lines|events)":.*//; s/.*"status":"([^"]+)".*/\1/')
    if [ "$status" = "$2" ]; then echo "OK: $3 -> $status"; return; fi
    sleep 1
  done
  echo "FAIL: $3 -> $status, expected $2"; exit 1
}

# place_order <product> <quantity>
place_order() {
  send /orders "{\"customerName\":\"Smoke test\",\"address\":\"1 Test Road\",\"city\":\"Demo\",\"pinCode\":\"302001\",\"items\":[{\"productId\":\"$1\",\"quantity\":$2}]}" | id_of
}

# test_order <scenario>
test_order() {
  send /admin/test-orders "{\"scenario\":\"$1\"}" | id_of
}
id_of() { sed -E 's/^\{"id":"([^"]+)".*/\1/'; }

# expect_refused <path> [cookie]
expect_refused() {
  local code
  code=$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/api$1" -H 'X-Area: staff' -H "Cookie: ${2:-}")
  case "$code" in 401|403) echo "OK: $1 refused with $code" ;; *) echo "FAIL: $1 answered $code"; exit 1 ;; esac
}

wait_for_site
sign_in

# Neither a visitor nor a guest who sends the shop's cookie as a back office cookie gets in.
GUEST="staff_session=$(echo "$COOKIE" | sed -E 's/^shop_session=([^;]+).*/\1/')"
for path in /admin/orders /admin/sales /stock/trace/11111111-1111-1111-1111-111111111111; do
  expect_refused "$path"
  expect_refused "$path" "$GUEST"
done

id=$(place_order mouse 1)
expect_status "$id" AwaitingPayment "1 mouse"
send "/orders/$id/pay" '{"approve":true}' >/dev/null
expect_status "$id" Paid "demo payment"
send "/orders/$id/cancel" >/dev/null
expect_status "$id" Cancelled "cancel"

if [ "${SKIP_COURIER:-}" = "" ]; then
  id=$(place_order mug 1)
  expect_status "$id" AwaitingPayment "1 mug"
  send "/orders/$id/pay" '{"approve":true}' >/dev/null
  echo "Waiting up to 3 minutes for the courier"
  sleep 110
  expect_status "$id" Shipped "picked up by the courier"
fi

expect_status "$(place_order monitor 20)" Rejected "more monitors than in stock"
expect_status "$(place_order no-such-product 1)" Rejected "unknown product"
expect_status "$(test_order CrashTwice)" AwaitingPayment "two crashes, then success" /admin/orders
expect_status "$(test_order DuplicateMessage)" AwaitingPayment "message delivered twice" /admin/orders
expect_status "$(test_order CrashAlways)" Rejected "gave up after five attempts" /admin/orders
echo "All checks passed"
