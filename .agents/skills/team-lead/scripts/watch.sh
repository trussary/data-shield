#!/usr/bin/env bash
# Round watcher for DataShield VN team-lead.
# Run in background right after spawning an implementer wave; wakes early when any ledger
# gains a BLOCKED, REQUEST, QUESTION, or PROPOSAL row, or at the heartbeat timeout.
#
#   .agents/skills/team-lead/scripts/watch.sh <ledger-dir> [heartbeat-minutes=8] [round-start-ref]
set -u

dir=${1:?usage: watch.sh <ledger-dir> [heartbeat-minutes] [round-start-ref]}
hb=${2:-8}
since=${3:-}

count() {
  cat "$dir"/*.md 2>/dev/null | grep -c -E '^\|[^|]*\| *(BLOCKED|REQUEST|QUESTION|PROPOSAL) *\|' | tr -d ' '
}

start=$(count)
deadline=$(( $(date +%s) + hb * 60 ))
reason="heartbeat (${hb} min)"

while [ "$(date +%s)" -lt "$deadline" ]; do
  now=$(count)
  if [ "$now" -gt "$start" ]; then
    reason="new BLOCKED/REQUEST/QUESTION/PROPOSAL rows ($start -> $now)"
    break
  fi
  sleep 15
done

echo "WAKE: $reason"
echo "--- ledgers"
for f in "$dir"/*.md; do
  [ -e "$f" ] || { echo "(no ledgers yet)"; break; }
  stats=$(grep -o -E '\b(DONE|VERIFIED-OK|BLOCKED|WON.T FIX|PROPOSAL|REQUEST|QUESTION)\b' "$f" | sort | uniq -c | tr '\n' ' ')
  age=$(( ( $(date +%s) - $(stat -f %m "$f" 2>/dev/null || stat -c %Y "$f") ) / 60 ))
  echo "$(basename "$f" .md): ${stats:-no rows} | ${age} min ago"
done

echo "--- needs the lead"
grep -n -E '^\|[^|]*\| *(BLOCKED|REQUEST|QUESTION|PROPOSAL) *\|' "$dir"/*.md 2>/dev/null | tail -15

echo "--- commits${since:+ since $since}"
git log --oneline ${since:+"$since"..} 2>/dev/null | head -20

echo "--- uncommitted"
git status --short 2>/dev/null | head -30

echo "--- load: $(uptime | sed 's/.*load average[s]*: //')"
