#!/bin/bash
# Prompt for the Linode Object Storage keys and save them in .env.
#   bash scripts/set-media-keys.sh
# Input is hidden. Other lines in .env are kept. Press Enter to keep a key that is already set.
set -euo pipefail
ENV_FILE="${1:-$(cd "$(dirname "$0")/.." && pwd)/.env}"

[ -t 0 ] || { echo "Run this in a terminal: it needs to prompt you for the keys." >&2; exit 1; }
[ ! -L "$ENV_FILE" ] || { echo "$ENV_FILE is a symlink; edit its target instead." >&2; exit 1; }
umask 077

ask() { # ask NAME LABEL -> sets REPLY_VALUE
  local name=$1 label=$2 current="" hint="" value
  [ ! -f "$ENV_FILE" ] || current=$(sed -n "s/^$name=//p" "$ENV_FILE" | tail -n 1)
  [ -z "$current" ] || hint=" (Enter keeps the current one)"
  while true; do
    read -rsp "$label$hint: " value; echo
    value=$(printf '%s' "$value" | tr -d '[:space:]')
    [ -n "$value" ] || value=$current
    if [ -z "$value" ]; then echo "  Nothing entered, try again."
    elif [[ ! $value =~ ^[A-Za-z0-9/+=_-]+$ ]]; then echo "  That has unexpected characters. Paste only the key, without quotes."
    else break; fi
  done
  echo "  Got ${#value} characters."
  REPLY_VALUE=$value
}

echo "Saving to $ENV_FILE. Nothing shows as you type or paste."
ask LINODE_S3_ACCESS_KEY "Access key"; access=$REPLY_VALUE
ask LINODE_S3_SECRET_KEY "Secret key"; secret=$REPLY_VALUE

# Write a private temporary file, then swap it in, so .env is never half-written.
tmp=$(mktemp "$ENV_FILE.XXXXXX")
trap 'rm -f "$tmp"' EXIT
[ ! -f "$ENV_FILE" ] || awk '!/^LINODE_S3_(ACCESS|SECRET)_KEY=/' "$ENV_FILE" > "$tmp"
printf 'LINODE_S3_ACCESS_KEY=%s\nLINODE_S3_SECRET_KEY=%s\n' "$access" "$secret" >> "$tmp"
chmod 600 "$tmp"
mv -f "$tmp" "$ENV_FILE"
echo "Saved both keys. Only your account can read the file."
