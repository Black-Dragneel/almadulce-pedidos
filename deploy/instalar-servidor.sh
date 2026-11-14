#!/usr/bin/env bash
# =====================================================================
# Instala el software del servidor EC2 (Ubuntu 24.04) para Pedidos Alma Dulce.
# Uso (dentro de la instancia):
#   bash instalar-servidor.sh https://github.com/USUARIO/almadulce-pedidos.git
# =====================================================================
set -euo pipefail
REPO="${1:?Indica la URL del repositorio de GitHub}"

echo "==> 1/5 Actualizando el sistema"
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get upgrade -y

echo "==> 2/5 Instalando Node.js 22 LTS, Nginx, Git, Certbot y cliente de PostgreSQL"
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs nginx git certbot python3-certbot-nginx postgresql-client
node -v && npm -v && nginx -v

echo "==> 3/5 Descargando el certificado de Amazon RDS para la conexión cifrada"
curl -fsSL -o /home/ubuntu/global-bundle.pem https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem

echo "==> 4/5 Clonando el repositorio e instalando dependencias"
cd /home/ubuntu
[ -d almadulce-pedidos ] || git clone "$REPO" almadulce-pedidos
cd almadulce-pedidos/backend && npm ci --omit=dev
cd ../frontend && npm ci && npm run build

echo "==> 5/5 Activando el firewall del sistema (solo SSH, HTTP y HTTPS)"
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable

echo
echo "Listo. Siguiente paso: crear backend/.env (ver deploy/env.produccion.ejemplo)"
