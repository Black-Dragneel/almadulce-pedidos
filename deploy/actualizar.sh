#!/usr/bin/env bash
# Actualiza la aplicación en el servidor con los últimos cambios de GitHub.
set -euo pipefail
cd /home/ubuntu/almadulce-pedidos
git pull
cd backend && npm ci --omit=dev
cd ../frontend && npm ci && npm run build
sudo systemctl restart almadulce
sudo systemctl --no-pager status almadulce | head -5
