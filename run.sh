#!/usr/bin/env sh
# MFA bypass lab — one command, localhost only.
# Needs Node.js (any recent version). No npm install, no dependencies.
set -e
cd "$(dirname "$0")"
PORT="${PORT:-7070}"
echo "Starting the MFA bypass lab on port $PORT ..."
echo "  Open http://localhost:$PORT  in Chrome."
exec node server.js
