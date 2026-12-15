#!/bin/bash
# Installs npm dependencies at the start of Claude Code cloud sessions,
# so tests, lint and build work straight away.
set -euo pipefail

# Only run in Claude Code cloud sessions; local machines manage their own installs.
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}"

# Skip the install if nothing that decides what gets installed has changed
# since the last successful install. The hash file lives inside node_modules,
# so it disappears with the packages and git ignores it.
hashes=node_modules/.session-start.sha256
if ! sha256sum --check --status "$hashes" 2>/dev/null; then
  rm -f "$hashes"
  npm ci --no-audit --no-fund
  sha256sum .claude/hooks/session-start.sh package.json package-lock.json > "$hashes"
fi
