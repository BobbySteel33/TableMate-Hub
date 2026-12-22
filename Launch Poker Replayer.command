#!/bin/bash
# Launch Poker Replayer Analyzer Database
APP_DIR="/Users/pg/Desktop/PK TOOLS/Poker Replayer Analyzer Database"
URL="http://localhost:5173"

cd "$APP_DIR" || exit 1

# If server is already running on port 5173, just open browser
if lsof -Pi :5173 -sTCP:LISTEN -t >/dev/null ; then
    echo "Poker Replayer Analyzer is already running. Opening browser..."
    open "$URL"
else
    echo "Starting Poker Replayer Analyzer on $URL..."
    (sleep 2 && open "$URL") &
    npx vite --port 5173
fi
