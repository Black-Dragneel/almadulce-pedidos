#!/usr/bin/env bash
# =====================================================================
# Despliegue completo de Pedidos Alma Dulce en la instancia EC2 (Ubuntu 24.04).
# Se ejecuta dentro del servidor, en la carpeta del repositorio clonado:
#
#   cd ~/almadulce-pedidos && bash deploy/desplegar-aws.sh
#
# Pide los datos de RDS y del dominio, y luego:
#   1. instala Node.js 22, Nginx, Certbot y el cliente de PostgreSQL
#   2. instala dependencias y compila la interfaz
#   3. crea backend/.env con secretos aleatorios (nunca se suben a GitHub)
#   4. prepara la base en RDS (tablas, procedimientos, permisos y datos de prueba)
#   5. deja la API como servicio de systemd
#   6. configura Nginx y el certificado HTTPS de Let's Encrypt
#   7. activa el firewall del sistema
# Se puede volver a ejecutar sin problema: no borra datos ni cambia los secretos ya creados.
# =====================================================================
set -euo pipefail
cd "$(dirname "$0")/.."
REPO_DIR="$(pwd)"

# IP pública de la instancia (metadatos de EC2) para proponer el dominio sslip.io
TOKEN=$(curl -fsS -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 60' || true)
IP=$(curl -fsS -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/public-ipv4 || true)
DOMINIO_SUGERIDO="${IP//./-}.sslip.io"

echo "=== Datos del despliegue (Enter acepta el valor entre corchetes) ==="
read -rp "Dominio [$DOMINIO_SUGERIDO]: " DOMINIO; DOMINIO="${DOMINIO:-$DOMINIO_SUGERIDO}"
read -rp "Endpoint de RDS (ej. almadulce-db.xxxx.us-east-1.rds.amazonaws.com): " RDS_HOST
read -rp "Usuario maestro de RDS [almadulce_admin]: " RDS_USER; RDS_USER="${RDS_USER:-almadulce_admin}"
read -rsp "Clave maestra de RDS (no se muestra al escribir): " RDS_PASS; echo
read -rp "Bucket de S3 [almadulce-dragneel]: " BUCKET; BUCKET="${BUCKET:-almadulce-dragneel}"
read -rp "Región [us-east-1]: " REGION; REGION="${REGION:-us-east-1}"

echo "==> 1/7 Instalando software del servidor"
sudo apt-get update -y
if ! command -v node >/dev/null || [ "$(node -v | cut -d. -f1)" != "v22" ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
fi
sudo apt-get install -y nodejs nginx certbot python3-certbot-nginx postgresql-client
curl -fsSL -o /home/ubuntu/global-bundle.pem https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem

echo "==> 2/7 Instalando dependencias y compilando la interfaz"
cd "$REPO_DIR/backend" && npm ci --omit=dev
cd "$REPO_DIR/frontend" && npm ci --include=dev && npm run build

echo "==> 3/7 Creando backend/.env"
ENV_FILE="$REPO_DIR/backend/.env"
RDS_PASS_URL=$(node -e 'console.log(encodeURIComponent(process.argv[1]))' "$RDS_PASS")
if [ -f "$ENV_FILE" ] && grep -q '^APP_DB_PASSWORD=' "$ENV_FILE"; then
  APP_PASS=$(grep '^APP_DB_PASSWORD=' "$ENV_FILE" | cut -d= -f2-)
  JWT=$(grep '^JWT_SECRET=' "$ENV_FILE" | cut -d= -f2-)
else
  APP_PASS=$(openssl rand -hex 24)
  JWT=$(openssl rand -hex 48)
fi
umask 077
cat > "$ENV_FILE" <<EOF
NODE_ENV=production
PORT=3000
HOST=127.0.0.1
TRUST_PROXY=1
DATABASE_ADMIN_URL=postgres://$RDS_USER:$RDS_PASS_URL@$RDS_HOST:5432/almadulce
APP_DB_PASSWORD=$APP_PASS
DATABASE_URL=postgres://almadulce_app:$APP_PASS@$RDS_HOST:5432/almadulce
DB_SSL=true
DB_SSL_CA=/home/ubuntu/global-bundle.pem
JWT_SECRET=$JWT
JWT_EXPIRES=8h
STORAGE_DRIVER=s3
AWS_REGION=$REGION
S3_BUCKET=$BUCKET
TZ_NEGOCIO=America/Santiago
EOF
umask 022

echo "==> 4/7 Preparando la base de datos en RDS"
export PGPASSWORD="$RDS_PASS" PGSSLMODE=verify-full PGSSLROOTCERT=/home/ubuntu/global-bundle.pem
if ! psql -h "$RDS_HOST" -U "$RDS_USER" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='almadulce'" | grep -q 1; then
  psql -h "$RDS_HOST" -U "$RDS_USER" -d postgres -c "CREATE DATABASE almadulce"
fi
unset PGPASSWORD
cd "$REPO_DIR/backend" && node scripts/db-setup.js --seed-si-vacia

echo "==> 5/7 Servicio systemd"
sudo cp "$REPO_DIR/deploy/almadulce.service" /etc/systemd/system/almadulce.service
sudo sed -i "s#/home/ubuntu/almadulce-pedidos#$REPO_DIR#g" /etc/systemd/system/almadulce.service
sudo systemctl daemon-reload
sudo systemctl enable almadulce
sudo systemctl restart almadulce
sleep 3
curl -fsS http://127.0.0.1:3000/api/salud && echo "  API funcionando" || echo "AVISO: la API no responde. Revisa: sudo journalctl -u almadulce -n 30"

echo "==> 6/7 Nginx y HTTPS"
sudo sed "s/TU_DOMINIO/$DOMINIO/" "$REPO_DIR/deploy/nginx-almadulce.conf" | sudo tee /etc/nginx/sites-available/almadulce >/dev/null
sudo ln -sf /etc/nginx/sites-available/almadulce /etc/nginx/sites-enabled/almadulce
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d "$DOMINIO" --non-interactive --agree-tos --register-unsafely-without-email --redirect \
  || echo "AVISO: no se pudo obtener el certificado HTTPS. La app queda en http://$DOMINIO"

echo "==> 7/7 Firewall del sistema (solo SSH, HTTP y HTTPS)"
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw --force enable

echo
echo "============================================================"
echo " Listo: https://$DOMINIO"
echo " Falta en la consola de AWS: S3 > $BUCKET > Permisos > CORS,"
echo " con el contenido de deploy/s3-cors.json y TU_DOMINIO = $DOMINIO"
echo "============================================================"
