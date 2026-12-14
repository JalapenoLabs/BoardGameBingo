#!/usr/bin/env bash
# Installs the party server as a user systemd service for this checkout and the Node on this PATH.
# Re-run it after moving the checkout or switching Node versions.
set -euo pipefail

project_directory="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
node_directory="$(dirname "$(command -v node)")"
unit_path="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/board-game-bingo.service"

mkdir -p "$(dirname "$unit_path")"
# Remove first: an older install may have linked this path to a file, and writing would go through the link.
rm -f "$unit_path"
sed \
  -e "s|@PROJECT_DIRECTORY@|$project_directory|g" \
  -e "s|@NODE_DIRECTORY@|$node_directory|g" \
  "$project_directory/deploy/board-game-bingo.service.template" \
  > "$unit_path"
systemctl --user daemon-reload

echo "Installed $unit_path for $project_directory (Node from $node_directory)"
echo "Start the game with: systemctl --user start board-game-bingo"
