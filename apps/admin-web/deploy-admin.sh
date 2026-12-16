#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
[ -f dist/index.html ] || { echo "dist/index.html missing - run: npx expo export --platform web"; exit 1; }
head -1 dist/_headers | grep -q '^/\*' || { echo "dist/_headers is wrong"; exit 1; }
printf "Cloudflare API token (hidden): "
read -rs CLOUDFLARE_API_TOKEN
echo
export CLOUDFLARE_API_TOKEN
npx wrangler deploy
unset CLOUDFLARE_API_TOKEN
echo "Checking the live site..."
sleep 20
curl -sI https://codebro-admin.kianpanuayan.workers.dev | head -12
