# Guion del video de defensa (máximo 10 minutos)

La diapositiva 21 de la clase 13 pide mostrar **interfaces, funcionalidades, base de datos y configuración**. Los tiempos suman 9:30 para dejar margen.

| Tiempo | Qué mostrar | Qué decir (idea, no leer textual) |
|---|---|---|
| 0:00 – 0:40 | Portada del informe o el README | Quién soy, el problema de Alma Dulce (pedidos perdidos en Instagram/WhatsApp) y qué resuelve la app. |
| 0:40 – 1:30 | Diagrama de la vista física (informe ES2, figura 2) | La arquitectura MVC y dónde corre cada parte en AWS: EC2 con Nginx y Node, RDS PostgreSQL y S3 privado. |
| 1:30 – 2:30 | **Cliente** en la URL pública: catálogo → agregar productos → nuevo pedido → mis pedidos | HU04 y HU05: catálogo sin sesión, total calculado con precios de la base, fecha no anterior a hoy. Intentar una fecha pasada y mostrar el mensaje. |
| 2:30 – 3:40 | **Ayudante**: registrar un pedido de Instagram, cambiar estado, registrar abono | HU06, HU07 y HU08: canal y quién lo registró, historial de estados, saldo. Mostrar que no ve Ventas ni Calendario. |
| 3:40 – 5:00 | **Administradora**: productos (subir foto), usuarios (crear y desactivar), calendario semana/mes, reporte | CRUD de productos y usuarios; la foto se sube a S3 con URL temporal; el pedido cancelado no suma en el reporte. |
| 5:00 – 5:30 | Celular (o DevTools en modo móvil) | Interfaz responsiva: misma app en celular y computador. |
| 5:30 – 7:00 | Consola de AWS: RDS (endpoint, *Publicly accessible: No*, cifrado, respaldos) y terminal con `psql` | Base de datos en la nube; tablas, `\df sp_*`, consulta `fn_reporte_ventas`, y `DELETE FROM pagos` rechazado por mínimo privilegio. |
| 7:00 – 8:00 | Consola: EC2 (rol IAM, security groups), S3 (bloqueo público, versionado, objeto de la foto), IAM (política) | Configuración de hardware y red: tipo de instancia, disco, reglas de puertos, rol sin claves. |
| 8:00 – 8:50 | Terminal SSH: `systemctl status almadulce`, `nginx -t`, candado HTTPS | Software instalado y configurado: Node 22, Nginx como proxy, systemd, Let's Encrypt. |
| 8:50 – 9:30 | GitHub: README, estructura de carpetas, scripts SQL y lista de commits | Evidencia del código y de su avance; cierre con lo que resuelve la app para Alma Dulce. |

**Consejos:** graba en 1080p, aumenta el zoom del navegador al 125 %, ten las sesiones de los tres roles abiertas en ventanas distintas (o una normal y otra de incógnito) y prueba el recorrido una vez antes de grabar.
