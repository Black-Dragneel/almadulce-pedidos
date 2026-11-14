# Guía de despliegue en AWS — Pedidos Alma Dulce

Esta guía lleva la aplicación desde GitHub hasta una URL pública con HTTPS, siguiendo la **vista física** definida en la Evaluación 2:

```
Navegador ──HTTPS──> EC2 (Nginx + Node.js) ──TLS──> Amazon RDS (PostgreSQL)
                          │
                          └──rol IAM──> Amazon S3 privado (fotos)
```

| Pieza | Servicio AWS | Configuración propuesta |
|---|---|---|
| Servidor de la aplicación | Amazon EC2 | Ubuntu Server 24.04, `t3.micro` (o `t2.micro`), disco 20 GB gp3 |
| Base de datos | Amazon RDS for PostgreSQL | `db.t4g.micro` (o `db.t3.micro`), 20 GB, sin acceso público, cifrada |
| Fotos de productos | Amazon S3 | Bucket privado, versionado, cifrado SSE-S3 |
| Permisos del servidor | IAM | Rol de instancia con solo `s3:PutObject` y `s3:GetObject` |
| Red | Security Groups | `sg-web` (80/443 abiertos, 22 solo tu IP) y `sg-db` (5432 solo desde `sg-web`) |
| Dominio y HTTPS | DuckDNS + Let's Encrypt | Subdominio gratuito apuntando a una IP elástica; certificado con Certbot |

> **Costos:** antes de empezar, revisa en **Billing → Free Tier** qué cubre tu cuenta y crea una alerta de presupuesto (paso 0). Los precios y cuotas cambian; no los asumas.
>
> **Región:** usa **la misma región para todo** (por ejemplo `us-east-1`, N. Virginia). Anótala: la vas a necesitar en el `.env`.

Cada paso marcado con **📸 CAPTURA** es una evidencia para el informe y el video (diapositivas 17–21 de la clase 13). Guárdalas en la carpeta `evidencias/aws/` del repositorio con el nombre indicado.

---

## Paso 0 — Alerta de presupuesto (recomendado)

1. Consola → **Billing and Cost Management → Budgets → Create budget**.
2. Plantilla **Zero spend budget** o **Monthly cost budget** con un monto bajo (ej. US$ 5) y tu correo.

## Paso 1 — Subir el código a GitHub

En tu computador, dentro de la carpeta `almadulce-pedidos`:

```bash
git remote add origin https://github.com/TU_USUARIO/almadulce-pedidos.git
git branch -M main
git push -u origin main
```

El repositorio puede ser **público** para que el profesor lo revise. El archivo `.env` **no** se sube (está en `.gitignore`).

📸 **CAPTURA** `01-github-repo.png`: página del repositorio con la lista de commits.

## Paso 2 — Bucket S3 para las fotos

1. **S3 → Create bucket**.
   - Nombre: `almadulce-fotos-TUAPELLIDO` (debe ser único en todo AWS).
   - Región: la elegida.
   - **Block all public access: activado** (el bucket es privado; las fotos se ven con URL temporales).
   - **Bucket Versioning: Enable**.
   - **Default encryption: SSE-S3**.
2. Entra al bucket → **Permissions → Cross-origin resource sharing (CORS) → Edit** y pega el contenido de `deploy/s3-cors.json`, cambiando `TU_DOMINIO` por tu dominio del paso 6 (ej. `almadulce-fran.duckdns.org`). Puedes volver a editarlo después de crear el dominio.

📸 **CAPTURA** `02-s3-bucket.png`: propiedades del bucket (bloqueo público, versionado, cifrado).
📸 **CAPTURA** `03-s3-cors.png`: configuración CORS.

## Paso 3 — Rol IAM para el servidor (mínimo privilegio)

1. **IAM → Policies → Create policy → JSON**: pega `deploy/iam-politica-s3.json` reemplazando `NOMBRE_DEL_BUCKET`. Nombre: `AlmaDulceFotosS3`.
2. **IAM → Roles → Create role** → Trusted entity: **AWS service → EC2** → adjunta `AlmaDulceFotosS3`. Nombre: `AlmaDulceEC2Role`.

Así el servidor sube y lee fotos **sin guardar claves de AWS** en el código ni en el `.env`.

📸 **CAPTURA** `04-iam-politica.png`: la política JSON con solo PutObject y GetObject.

## Paso 4 — Security Groups

**EC2 → Security Groups → Create security group** (en la VPC por defecto):

| Nombre | Regla de entrada | Origen |
|---|---|---|
| `sg-web` | HTTP 80 | `0.0.0.0/0` |
| `sg-web` | HTTPS 443 | `0.0.0.0/0` |
| `sg-web` | SSH 22 | **My IP** (solo tu IP) |
| `sg-db` | PostgreSQL 5432 | el security group `sg-web` (no una IP) |

Con esto la base de datos **no es accesible desde internet**: solo el servidor de la aplicación puede conectarse.

📸 **CAPTURA** `05-security-groups.png`: reglas de entrada de ambos grupos.

## Paso 5 — Base de datos en Amazon RDS

1. **RDS → Create database → Standard create**.
   - Engine: **PostgreSQL** (versión 16 o superior).
   - Template: **Free tier** (si tu cuenta lo ofrece) o **Dev/Test**.
   - DB instance identifier: `almadulce-db`.
   - Master username: `almadulce_admin` · Credentials management: **Self managed** · contraseña larga (guárdala).
   - Instance class: `db.t4g.micro` o `db.t3.micro`.
   - Storage: 20 GB gp3, sin autoescalado.
   - Connectivity: **Don't connect to an EC2 compute resource**, **Public access: No**, VPC security group: **`sg-db`** (quita el `default`).
   - Additional configuration → **Initial database name: `almadulce`**.
   - Backup: dejar **respaldos automáticos activados**. Encryption: **activado**.
2. Espera a que el estado quede en **Available** y copia el **Endpoint**.

📸 **CAPTURA** `06-rds-resumen.png`: pestaña *Connectivity & security* (endpoint, puerto, VPC, *Publicly accessible: No*).
📸 **CAPTURA** `07-rds-configuracion.png`: pestaña *Configuration* (motor, versión, clase, almacenamiento, cifrado).
📸 **CAPTURA** `08-rds-respaldos.png`: pestaña *Maintenance & backups*.

## Paso 6 — Servidor EC2, IP elástica y dominio

1. **EC2 → Launch instance**.
   - Nombre: `almadulce-app`.
   - AMI: **Ubuntu Server 24.04 LTS**.
   - Tipo: `t3.micro` (o `t2.micro`).
   - Key pair: crea uno (`almadulce-key.pem`) y guárdalo.
   - Network settings → **Select existing security group → `sg-web`**.
   - Storage: 20 GB gp3.
   - Advanced details → **IAM instance profile: `AlmaDulceEC2Role`**.
2. **EC2 → Elastic IPs → Allocate** y luego **Associate** a la instancia (así la IP no cambia si la apagas).
3. Dominio gratuito: entra a **duckdns.org** con tu cuenta de Google o GitHub, crea un subdominio (ej. `almadulce-fran`) y en *current ip* pon la **IP elástica** → *update ip*. Tu dominio será `almadulce-fran.duckdns.org`.

📸 **CAPTURA** `09-ec2-instancia.png`: detalle de la instancia (tipo, AMI, IP elástica, rol IAM, security group).

## Paso 7 — Instalar el software en el servidor

Desde tu computador (en Windows usa PowerShell; el `.pem` debe estar en la carpeta actual):

```bash
ssh -i almadulce-key.pem ubuntu@IP_ELASTICA
```

Ya dentro del servidor:

```bash
curl -fsSL -o instalar.sh https://raw.githubusercontent.com/TU_USUARIO/almadulce-pedidos/main/deploy/instalar-servidor.sh
bash instalar.sh https://github.com/TU_USUARIO/almadulce-pedidos.git
```

El script instala **Node.js 22, Nginx, Git, Certbot y el cliente de PostgreSQL**, descarga el certificado de RDS, clona el repo, instala dependencias, compila la interfaz y activa el firewall `ufw`.

📸 **CAPTURA** `10-software-versiones.png`: salida de `node -v && npm -v && nginx -v && psql --version`.

## Paso 8 — Variables de entorno y base de datos

```bash
cd ~/almadulce-pedidos/backend
cp ../deploy/env.produccion.ejemplo .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # copia el resultado para JWT_SECRET
nano .env      # completa ENDPOINT_RDS, claves, región, bucket y JWT_SECRET
chmod 600 .env
```

Crea las tablas, los procedimientos almacenados, el usuario `almadulce_app` con permisos mínimos y los datos de prueba:

```bash
npm run db:setup -- --seed
```

Comprueba desde el servidor que la base está en RDS y que el usuario de la aplicación **no puede borrar**:

```bash
psql "host=ENDPOINT_RDS dbname=almadulce user=almadulce_app sslmode=verify-full sslrootcert=/home/ubuntu/global-bundle.pem" \
  -c "\dt" -c "\df sp_*" -c "SELECT * FROM fn_reporte_ventas(current_date - 30, current_date + 30);" -c "DELETE FROM pagos;"
```

La última línea debe responder `permission denied for table pagos`.

📸 **CAPTURA** `11-db-setup.png`: salida de `npm run db:setup -- --seed`.
📸 **CAPTURA** `12-rds-tablas-procedimientos.png`: salida de `\dt`, `\df sp_*`, el reporte y el `permission denied`.

## Paso 9 — Servicio, Nginx y HTTPS

```bash
# Servicio systemd (arranca solo y se reinicia si falla)
sudo cp ~/almadulce-pedidos/deploy/almadulce.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now almadulce
sudo systemctl status almadulce --no-pager

# Nginx como proxy inverso
sudo cp ~/almadulce-pedidos/deploy/nginx-almadulce.conf /etc/nginx/sites-available/almadulce
sudo sed -i 's/TU_DOMINIO/almadulce-fran.duckdns.org/' /etc/nginx/sites-available/almadulce
sudo ln -s /etc/nginx/sites-available/almadulce /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

# Certificado HTTPS gratuito (Let's Encrypt) con redirección automática desde HTTP
sudo certbot --nginx -d almadulce-fran.duckdns.org --redirect -m TU_CORREO --agree-tos -n
```

Verifica: `curl -I https://almadulce-fran.duckdns.org/api/salud` debe responder `200`.

📸 **CAPTURA** `13-systemd-nginx.png`: `systemctl status almadulce` y `nginx -t`.
📸 **CAPTURA** `14-certbot-https.png`: certificado emitido y el candado en el navegador.

## Paso 10 — Prueba final en internet

1. Abre `https://almadulce-fran.duckdns.org` y entra con las credenciales de prueba (README).
2. Como administradora, edita un producto y **sube una foto**: debe verse en el catálogo.
3. En **S3 → bucket → carpeta `productos/`** debe aparecer el archivo.

📸 **CAPTURA** `15-app-publica.png`: la aplicación funcionando con la URL pública.
📸 **CAPTURA** `16-s3-objeto-foto.png`: el objeto subido en el bucket.

---

## Actualizar la aplicación después de un cambio

```bash
bash ~/almadulce-pedidos/deploy/actualizar.sh
```

## Problemas frecuentes

| Síntoma | Causa probable | Solución |
|---|---|---|
| `db:setup` se queda pegado o da *timeout* | `sg-db` no permite la entrada desde `sg-web` | Revisa la regla 5432 del paso 4 |
| `self-signed certificate in certificate chain` | Falta el certificado de RDS | Revisa `DB_SSL_CA=/home/ubuntu/global-bundle.pem` |
| La app no arranca y muestra "Configuración inválida" | Falta una variable en `.env` | El mensaje indica cuál; corrígela y `sudo systemctl restart almadulce` |
| La foto no sube (error de red/CORS) | El dominio no está en el CORS del bucket | Corrige `AllowedOrigins` con `https://` y tu dominio exacto |
| Certbot falla | El dominio aún no apunta a la IP elástica o el puerto 80 está cerrado | Revisa DuckDNS y `sg-web` |
| Ver errores del servidor | — | `journalctl -u almadulce -n 50 --no-pager` |

## Al terminar el semestre

Para no generar costos: elimina la instancia RDS (puedes crear un *snapshot* final), termina la instancia EC2, **libera la IP elástica**, vacía y elimina el bucket.
