#!/bin/bash
cd "$(dirname "$0")"
if command -v python3 >/dev/null 2>&1; then
  python3 chess_coach.py
else
  echo "Python 3 is not installed. Get it from https://www.python.org/downloads/"
  read -n 1 -s -r -p "Press any key to close."
fi
