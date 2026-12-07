# AddyShop

Tienda de ropa en línea, migrada de PHP/MySQL a **React + Node.js + Hasura (GraphQL) + PostgreSQL**.

## Funcionalidades

- Catálogo por categorías, guía de tallas con medidas y aviso de stock insuficiente.
- Carrito, pago con **Wompi** (sandbox) y cancelación automática de pedidos sin pagar en 24 h.
- Registro, inicio de sesión, verificación de correo y recuperación de contraseña.
- **Mis pedidos** con seguimiento en tiempo real (suscripciones de Hasura) y rastreo con Coordinadora.
- Panel de administración: productos, pedidos, envíos (con correo al cliente) y usuarios.
- Diseño adaptable a celulares.

## Arquitectura

```
Navegador (React + Vite, :5173)
   ├── /graphql  ──► Hasura (:8080) ──► PostgreSQL (:5432)
   │                 lecturas y cambios con permisos por rol
   └── /api      ──► Backend Node/Express (:4000) ──► PostgreSQL
                     login (emite el JWT), registro, pagos Wompi,
                     correos, subida de imágenes, envíos
```

- El backend firma un **JWT** con los roles de Hasura: `anonymous` (visitante), `user` (cliente) y `tienda_admin`.
- Hasura revisa ese JWT y aplica los permisos de cada rol. Por ejemplo, un cliente solo ve sus propios pedidos.
- El navegador nunca conoce el *admin secret* de Hasura.
- Los precios y el stock se validan en el servidor, no se confía en lo que envíe el navegador.

| Carpeta | Contenido |
|---|---|
| `frontend/` | React 19 + Vite + React Router |
| `backend/` | Express 5, autenticación, Wompi, correos (nodemailer) |
| `db/esquema.sql` | Estructura completa de la base (para instalar desde cero) |
| `db/datos_ejemplo.sql` | Catálogo de ejemplo (7 productos) |
| `db/hasura_metadata.json` | Configuración de Hasura: tablas, relaciones y permisos |
| `db/migraciones/` | Cambios incrementales (solo para actualizar una base existente) |

## Requisitos

- [Node.js](https://nodejs.org) 20 o superior
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

## Instalación

Todos los comandos se ejecutan desde la carpeta del proyecto.

### 1. Variables de entorno

```bash
cp .env.example .env
cp backend/.env.example backend/.env
```

En Windows PowerShell usa `copy` en lugar de `cp`.

Edita los dos archivos:

- `POSTGRES_PASSWORD` (raíz) debe ser igual a `PGPASSWORD` (backend).
- `JWT_SECRET` debe ser **igual** en los dos archivos. Puedes generar uno con:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- Para **pagos**: llaves de prueba de Wompi, en [comercios.wompi.co](https://comercios.wompi.co), modo *Sandbox*.
- Para **correos** (verificación, recuperación, envíos): una cuenta de Gmail con [contraseña de aplicación](https://myaccount.google.com/apppasswords).

Sin Wompi o sin Gmail la tienda funciona igual: solo fallan el pago o el envío de correos.

### 2. Base de datos y Hasura

```bash
docker compose up -d
```

Espera unos segundos a que arranquen. Luego copia los archivos al contenedor y carga la estructura y los productos de ejemplo. Estos comandos funcionan igual en PowerShell, CMD y bash:

```bash
docker compose cp db/esquema.sql postgres:/tmp/esquema.sql
docker compose cp db/datos_ejemplo.sql postgres:/tmp/datos_ejemplo.sql
docker compose exec postgres psql -U app -d addyshop -v ON_ERROR_STOP=1 -f /tmp/esquema.sql
docker compose exec postgres psql -U app -d addyshop -v ON_ERROR_STOP=1 -f /tmp/datos_ejemplo.sql
```

Después carga la configuración de Hasura (tablas, relaciones y permisos):

```bash
node db/hasura_aplicar.js
```

Debe responder: `Hasura configurado: tablas, relaciones y permisos cargados.`

### 3. Backend

```bash
cd backend
npm install
npm start
```

Queda en http://localhost:4000.

### 4. Frontend (en otra terminal)

```bash
cd frontend
npm install
npm run dev
```

Abre **http://addyshop.localhost:5173**.

Se usa `addyshop.localhost` y no `localhost` porque Wompi rechaza las direcciones `localhost` al volver del pago. Los navegadores resuelven `*.localhost` solos, sin configurar nada.

## Crear el administrador

1. Regístrate en la tienda con **Crear cuenta**.
2. Convierte esa cuenta en administrador (cambia el correo):

   ```bash
   docker compose exec postgres psql -U app -d addyshop -c "UPDATE users SET rol = 'admin', verified = true WHERE email = 'tu-correo@ejemplo.com'"
   ```

3. Cierra sesión y vuelve a entrar. Aparece el menú **Panel admin**.

## Probar un pago

En el sandbox de Wompi usa la tarjeta de prueba **4242 4242 4242 4242**, con cualquier fecha futura y cualquier CVC.

Al volver a la tienda, el pago se confirma consultando a Wompi. Para recibir los avisos automáticos (*webhook*), el backend tendría que estar publicado en internet.

## Estructura de la base

| Tabla | Para qué sirve |
|---|---|
| `users` | Clientes y administradores (contraseñas con bcrypt) |
| `productos`, `producto_tallas`, `producto_medidas` | Catálogo, tallas disponibles y guía de medidas |
| `pedidos`, `pedido_detalles` | Pedidos con los precios del momento de la compra |
| `pedido_seguimiento` | Historial de estados (lo llena un *trigger*) |
| `tokens_usuario` | Enlaces de verificación y recuperación (solo se guarda su hash) |
