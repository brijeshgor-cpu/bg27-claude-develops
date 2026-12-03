#!/bin/bash
# Bundle the page + API into one _worker.js and upload it straight to Cloudflare Pages (bg27-wordflow).
set -e
cd "$(dirname "$0")"
A=32d4d4bcdb3511c48210e711f67006e0
npx esbuild src/worker.js --bundle --format=esm --loader:.html=text --outfile=dist/_worker.js --log-level=warning
curl -sS -X POST "https://api.cloudflare.com/client/v4/accounts/$A/pages/projects/bg27-wordflow/deployments" \
  -F "manifest={}" -F "branch=main" -F "_worker.js=@dist/_worker.js;type=application/javascript" \
  | python3 -c 'import json,sys;d=json.load(sys.stdin);print("ok" if d["success"] else d["errors"], (d.get("result") or {}).get("url"))'
