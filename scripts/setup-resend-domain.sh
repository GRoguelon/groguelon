#!/usr/bin/env bash
# Set up email sending for the contact form, from the command line:
#   1. create the domain in Resend (if it doesn't exist yet),
#   2. add the DNS records Resend requires in DNSimple (skipping ones already there),
#   3. ask Resend to verify the domain and wait for the result.
#
# Only ADDS records (DKIM on resend._domainkey, MX + SPF on the `send` subdomain).
# Existing records on the domain are never modified or deleted.
#
# Usage:  [RESEND_REGION=eu-west-1] scripts/setup-resend-domain.sh [domain]   (default: groguelon.fr, us-east-1)
# Needs:  RESEND_API_KEY  — a Resend key with *Full access* (creating domains requires it)
#         DNSIMPLE_TOKEN  — a DNSimple *account* API token
# Both are prompted for (hidden) if not set in the environment. Nothing is saved.

set -euo pipefail

DOMAIN="${1:-groguelon.fr}"
REGION="${RESEND_REGION:-us-east-1}"
RESEND=https://api.resend.com
DNSIMPLE=https://api.dnsimple.com/v2

command -v jq >/dev/null || { echo "jq is required (brew install jq)" >&2; exit 1; }
case "$REGION" in
  us-east-1|eu-west-1|sa-east-1|ap-northeast-1) ;;
  *) echo "✗ Unknown Resend region '$REGION'. Use one of: us-east-1, eu-west-1 (Ireland), sa-east-1, ap-northeast-1." >&2; exit 1 ;;
esac

if [ -z "${RESEND_API_KEY:-}" ]; then read -rsp "Resend API key (full access): " RESEND_API_KEY; echo; fi
if [ -z "${DNSIMPLE_TOKEN:-}" ]; then read -rsp "DNSimple account API token: " DNSIMPLE_TOKEN; echo; fi

# Call an API; on an HTTP error, print the API's own message and stop.
call() { # label url method json [extra curl args...]
  local label="$1" url="$2" method="$3" data="${4:-}"; shift 4
  local body status
  body="$(curl -sS -X "$method" "$url" "$@" ${data:+-d "$data"} -w $'\n%{http_code}')"
  status="${body##*$'\n'}"; body="${body%$'\n'*}"
  if [ "$status" -ge 400 ]; then
    echo "✗ $label $method ${url#https://} failed (HTTP $status):" >&2
    jq -r '.message // .error // .' <<<"$body" >&2 2>/dev/null || echo "$body" >&2
    exit 1
  fi
  printf '%s' "$body"
}
resend()   { call Resend   "$RESEND$2"   "$1" "${3:-}" -H "Authorization: Bearer $RESEND_API_KEY" -H "Content-Type: application/json"; }
dnsimple() { call DNSimple "$DNSIMPLE$2" "$1" "${3:-}" -H "Authorization: Bearer $DNSIMPLE_TOKEN" -H "Content-Type: application/json" -H "Accept: application/json"; }

# ── 1. Resend domain ─────────────────────────────────────────────────────────
echo "→ Looking for $DOMAIN in Resend…"
DOMAIN_ID="$(resend GET /domains | jq -r --arg d "$DOMAIN" '.data[] | select(.name == $d) | .id' | head -1)"
if [ -z "$DOMAIN_ID" ]; then
  echo "→ Creating $DOMAIN in Resend (region $REGION)…"
  DOMAIN_ID="$(resend POST /domains "$(jq -n --arg n "$DOMAIN" --arg r "$REGION" '{name: $n, region: $r}')" | jq -r .id)"
fi
echo "  Resend domain id: $DOMAIN_ID"
RECORDS="$(resend GET "/domains/$DOMAIN_ID" | jq -c '.records[]')"

# ── 2. DNSimple records ──────────────────────────────────────────────────────
ACCOUNT_ID="$(dnsimple GET /whoami | jq -r '.data.account.id // empty')"
[ -n "$ACCOUNT_ID" ] || { echo "✗ Use a DNSimple *account* token (not a user token)." >&2; exit 1; }
EXISTING="$(dnsimple GET "/$ACCOUNT_ID/zones/$DOMAIN/records?per_page=100")"

echo "→ Adding DNS records in DNSimple (account $ACCOUNT_ID)…"
while IFS= read -r record; do
  type="$(jq -r .type <<<"$record")"
  # Resend gives names relative to the domain ("send", "resend._domainkey"); strip a full suffix just in case.
  name="$(jq -r .name <<<"$record" | sed -E "s/\.?${DOMAIN//./\\.}\.?$//")"
  content="$(jq -r .value <<<"$record" | sed -E 's/^"(.*)"$/\1/')"
  priority="$(jq -r '.priority // empty' <<<"$record")"

  if jq -e --arg n "$name" --arg t "$type" --arg c "$content" \
       '.data[] | select(.name == $n and .type == $t and (.content | ltrimstr("\"") | rtrimstr("\"")) == $c)' \
       <<<"$EXISTING" >/dev/null; then
    echo "  = $type ${name:-@} already present"
    continue
  fi
  body="$(jq -n --arg n "$name" --arg t "$type" --arg c "$content" --arg p "$priority" \
          '{name: $n, type: $t, content: $c, ttl: 3600} + (if $p == "" then {} else {priority: ($p | tonumber)} end)')"
  dnsimple POST "/$ACCOUNT_ID/zones/$DOMAIN/records" "$body" >/dev/null
  echo "  + $type ${name:-@} → ${content:0:60}$([ ${#content} -gt 60 ] && echo …)"
done <<<"$RECORDS"

# ── 3. Verify ────────────────────────────────────────────────────────────────
echo "→ Asking Resend to verify $DOMAIN…"
resend POST "/domains/$DOMAIN_ID/verify" >/dev/null
for attempt in $(seq 1 20); do
  status="$(resend GET "/domains/$DOMAIN_ID" | jq -r .status)"
  echo "  status: $status"
  case "$status" in
    verified) echo "✓ $DOMAIN is verified. The Worker can now send from it."; exit 0 ;;
    failed)   echo "✗ Verification failed. Check the records in the Resend dashboard." >&2; exit 1 ;;
  esac
  sleep 15
done
echo "… Still pending: DNS can take a while. Re-check later with:"
echo "   curl -s $RESEND/domains/$DOMAIN_ID -H \"Authorization: Bearer \$RESEND_API_KEY\" | jq .status"
