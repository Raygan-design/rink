#!/usr/bin/env bash
# Saves the two GitHub secrets the nightly picture backup needs: the live project address and its service key.
# The key is typed hidden and goes straight into GitHub; nothing is written to a file or shown on screen.
# Find the key in Supabase → project rink → Project Settings → API Keys → "service_role" (secret).
set -euo pipefail
printf '%s' "https://qwpekudkjisuptjqwzfz.supabase.co" | gh secret set SUPABASE_URL --repo Raygan-design/rink
read -r -s -p "Supabase service_role key (typing is hidden), then press Enter: " K
echo
[ -n "$K" ] || { echo "Empty."; exit 1; }
printf '%s' "$K" | gh secret set SUPABASE_SERVICE_KEY --repo Raygan-design/rink
echo "Saved. Tell Claude: done."
