#!/usr/bin/env bash
# Asks for the Supabase DATABASE password (typing is hidden), builds the connection string for the backup job,
# and saves it straight into GitHub as the SUPABASE_DB_URL secret. Nothing is written to a file or shown on screen.
set -euo pipefail
REF="qwpekudkjisuptjqwzfz"
HOST="aws-1-eu-west-1.pooler.supabase.com"
read -r -s -p "Supabase database password (letters and numbers only), then press Enter: " PW
echo
case "$PW" in ""|*[!A-Za-z0-9]*) echo "That has spaces or symbols (or is empty). Use a password with only letters and numbers."; exit 1;; esac
printf '%s' "postgresql://postgres.${REF}:${PW}@${HOST}:5432/postgres" | gh secret set SUPABASE_DB_URL --repo Raygan-design/rink
echo "Saved. Tell Claude: done."
