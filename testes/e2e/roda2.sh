#!/bin/bash
cd /tmp/teste; mkdir -p "$1"; shift_dir=$1; shift
for t in "$@"; do
  if [[ $t == *.mjs ]]; then out=$(cd /home/claude/app-estudos && timeout 120 node /tmp/teste/$t 2>&1); else out=$(timeout 240 python3 $t 2>&1); fi
  echo "$out" > "$shift_dir/$t.txt"
  echo "== $t: $(echo "$out" | tail -2 | tr '\n' ' ' | cut -c1-200)"
done
