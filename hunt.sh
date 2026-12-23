#!/bin/zsh
cd "$(dirname "$0")"
export PAGES=${PAGES:-4}
while true; do
  node run.js scan-sol  >> data/hunt.log 2>&1
  node run.js check-sol >> data/hunt.log 2>&1
  node run.js scan-evm >> data/hunt.log 2>&1
  node run.js check-evm >> data/hunt.log 2>&1
  echo "--- cycle $(date) ---" >> data/hunt.log
  sleep 20
done
