#!/bin/zsh
cd "$(dirname "$0")"
while true; do
  gh workflow run hunt.yml -R Theromich/sweeper-grid >/dev/null 2>&1
  sleep 600
done
