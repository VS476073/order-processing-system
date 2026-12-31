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

# A guest visit gives a sign-in cookie, which every order request needs.
sign_in() {
  COOKIE=$(curl -sf -D - -o /dev/null -X POST "$BASE_URL/api/auth/guest" | tr -d '\r' | sed -nE 's/^set-cookie: (shop_session=[^;]+).*/\1/Ip')
}

# send <path> [json]
send() {
  curl -sf -X POST "$BASE_URL/api$1" -H "Cookie: $COOKIE" -H 'Content-Type: application/json' -d "${2:-{\}}"
}

# expect_status <order id> <status> <what is tested>
expect_status() {
  local status=""
  for _ in $(seq 1 60); do
    status=$(curl -sf "$BASE_URL/api/orders/$1" -H "Cookie: $COOKIE" | sed -E 's/"(lines|events)":.*//; s/.*"status":"([^"]+)".*/\1/')
    if [ "$status" = "$2" ]; then echo "OK: $3 -> $status"; return; fi
    sleep 1
  done
  echo "FAIL: $3 -> $status, expected $2"; exit 1
}

# place_order <product> <quantity> <scenario>
place_order() {
  send /orders "{\"customerName\":\"Smoke test\",\"address\":\"1 Test Road\",\"city\":\"Demo\",\"pinCode\":\"302001\",\"items\":[{\"productId\":\"$1\",\"quantity\":$2}],\"scenario\":\"$3\"}" |
    sed -E 's/^\{"id":"([^"]+)".*/\1/'
}

wait_for_site
sign_in

id=$(place_order mouse 1 Normal)
expect_status "$id" AwaitingPayment "1 mouse"
send "/orders/$id/pay" '{"approve":true}' >/dev/null
expect_status "$id" Paid "demo payment"
send "/orders/$id/cancel" >/dev/null
expect_status "$id" Cancelled "cancel"

if [ "${SKIP_COURIER:-}" = "" ]; then
  id=$(place_order mug 1 Normal)
  expect_status "$id" AwaitingPayment "1 mug"
  send "/orders/$id/pay" '{"approve":true}' >/dev/null
  echo "Waiting up to 3 minutes for the demo courier"
  sleep 110
  expect_status "$id" Shipped "picked up by the demo courier"
fi

expect_status "$(place_order monitor 20 Normal)" Rejected "more monitors than in stock"
expect_status "$(place_order no-such-product 1 Normal)" Rejected "unknown product"
expect_status "$(place_order mug 1 CrashTwice)" AwaitingPayment "two crashes, then success"
expect_status "$(place_order mug 1 DuplicateMessage)" AwaitingPayment "message delivered twice"
expect_status "$(place_order mug 1 CrashAlways)" Rejected "gave up after five attempts"
echo "All checks passed"
