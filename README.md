# OrderFast

Plataforma de pedidos para cafetería/pastelería: los clientes piden desde la mesa (vía QR) o para llevar, sin necesidad de crear una cuenta, y el staff atiende y despacha los pedidos desde un panel. Login opcional solo para acceder a beneficios (puntos y cupones de fidelización).

Proyecto universitario, adaptado del concepto original **MitrufelyWeb** (una tienda de pastelería en FastAPI + React) hacia un modelo más simple de cafetería con pedidos para mesa/para llevar, backend reconstruido desde cero en **Express + TypeScript**.

## Demo

| Recurso | URL |
|---|---|
| API en producción | https://orderfast-backend.vercel.app |
| Documentación interactiva (Swagger) | https://orderfast-backend.vercel.app/api/docs/ |
| Health check | https://orderfast-backend.vercel.app/health |

## Stack tecnológico

- **Backend:** Express + TypeScript, desplegado en Vercel (Functions, detección zero-config de Express)
- **Frontend:** React + TypeScript + Vite (TanStack Query, Zustand, Tailwind), desplegado en Vercel
- **Base de datos:** MongoDB Atlas (free tier) + Mongoose
- **Autenticación:** Supabase Auth (JWT firmado con ES256, verificado contra el JWKS del proyecto — sin backend propio de login/logout/refresh)
- **Tiempo real:** Supabase Realtime (Broadcast) — ver [`docs/FLUJO_Y_MEJORA.md`](docs/FLUJO_Y_MEJORA.md)
- **Documentación de API:** OpenAPI 3.0 servido con Swagger UI
- **Validación:** Zod, con mensajes de error centralizados y en español
- **QR:** generación de códigos QR por mesa con la librería `qrcode`
- **Pruebas:** Jest + Supertest + `mongodb-memory-server` en el backend (unitarias e integración de API); Vitest en el frontend. Ambas suites corren en GitHub Actions

## Estructura del repo

```
OrderFast/
├── backend/         # API Express + TypeScript (este documento cubre principalmente el backend)
├── frontend/        # Aplicación web React: carta, carrito, checkout, seguimiento, mi cuenta, notificaciones, panel de staff y administración
└── .github/         # CI de backend y frontend, health check y mantenimiento programado de pedidos
```

---

## Cómo levantar el proyecto localmente

```bash
cd backend
npm install
cp .env.example .env
# completar .env con tus credenciales (ver tabla de variables más abajo)
npm run dev
```

El servidor queda en `http://localhost:4000`, con Swagger en `http://localhost:4000/api/docs`.

Frontend:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

### Variables de entorno (`backend/.env`)

| Variable | Obligatoria | Descripción |
|---|---|---|
| `NODE_ENV` | No (default `development`) | `development` / `production` / `test` |
| `PORT` | No (default `4000`) | Puerto del servidor local |
| `ALLOWED_ORIGINS` | No | Orígenes permitidos por CORS, separados por coma |
| `MONGODB_URI` | **Sí** | Connection string de MongoDB Atlas |
| `FRONTEND_URL` | No (default `http://localhost:5173`) | URL pública del frontend; se usa para armar el link que codifica el QR de cada mesa |
| `SUPABASE_URL` | **Sí** | URL del proyecto de Supabase |
| `SUPABASE_ANON_KEY` | **Sí** | Publishable key de Supabase (pública, segura de compartir) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Sí** | Secret key de Supabase (solo backend, nunca compartir) |
| `AVERAGE_PREP_MINUTES` | No (default `5`) | Minutos promedio de preparación por pedido, usado en `/orders/wait-estimate` |
| `RATE_LIMIT_WINDOW_MS` | No (default `600000`) | Ventana del límite de solicitudes, en milisegundos |
| `RATE_LIMIT_MAX` | No (default `1500`) | Máximo de solicitudes por IP a la API dentro de la ventana. Es holgado porque los comensales en el wifi del local comparten IP |
| `ORDER_CREATE_RATE_LIMIT_MAX` | No (default `30`) | Máximo de pedidos creados por IP (o por cliente con sesión) dentro de la ventana. El personal está exento |
| `ORDER_PENDING_TIMEOUT_MINUTES` | No (default `30`) | Minutos que un pedido puede seguir `PENDING` antes de cancelarse automáticamente |
| `DNI_LOOKUP_RATE_LIMIT_MAX` | No (default `10`) | Consultas de DNI por IP dentro de la ventana |
| `DECOLECTA_TOKEN` | No | Token de [Decolecta](https://decolecta.com) para consultar DNI reales. Sin él se usa un proveedor simulado |
| `CRON_SECRET` | Para el mantenimiento | Secreto (mín. 16 caracteres) que protege `POST /maintenance/run`. Debe coincidir con el secret `CRON_SECRET` del repositorio en GitHub |

### Scripts disponibles

| Script | Uso |
|---|---|
| `npm run dev` | Levanta el servidor local con recarga automática |
| `npm run build` | Compila TypeScript (`tsc`) |
| `npm run typecheck` | Solo valida tipos, sin generar archivos |
| `npm test` | Pruebas unitarias y de integración (Jest). Las de integración levantan un MongoDB en memoria; la primera vez descargan el binario |
| `npm run promote-user -- <email> <ROL>` | Sube el rol de un usuario ya logueado a `CUSTOMER`/`STAFF`/`ADMIN`. Necesario para crear el primer `ADMIN` del sistema |
| `npm run get-token -- <email> <password>` | Genera un `access_token` de Supabase para pegar en el botón "Authorize" de Swagger, sin usar el SDK ni escribir código |

---

## Cómo probar la API sin instalar nada

1. Abre https://orderfast-backend.vercel.app/api/docs/
2. Consigue un token de acceso. Dos formas:
   - **Con el SDK real** (lo que hace la app de verdad): `@supabase/supabase-js` → `signUp` / `signInWithPassword` → `session.access_token`.
   - **Rápido, sin código** (para pruebas manuales): pega esto en la terminal reemplazando el correo/clave por un usuario tuyo de Supabase:
     ```bash
     curl -X POST "https://vmlqsxaovxwnnzfmqsub.supabase.co/auth/v1/token?grant_type=password" \
       -H "apikey: sb_publishable_dyEBP-pnJfDjVhNy6Vqf2g_115RT-yr" \
       -H "Content-Type: application/json" \
       -d '{"email":"tu-correo","password":"tu-clave"}'
     ```
3. Copia el `access_token` de la respuesta y pégalo en el botón **Authorize** de Swagger (sin la palabra `Bearer`, Swagger la agrega sola).
4. Si necesitas probar endpoints de `ADMIN`/`STAFF`, alguien con acceso al backend debe correr `npm run promote-user -- tu-correo ADMIN` una vez (el usuario debe haber iniciado sesión al menos una vez antes, para que exista su perfil).

No hay endpoints de login/logout/refresh en esta API — eso lo maneja Supabase directamente. El backend solo verifica el token ya emitido.

---

## Módulos del backend

### `auth` — Autenticación y autorización
No expone rutas propias. Verifica el JWT de Supabase (firmado ES256) contra el JWKS del proyecto (`{SUPABASE_URL}/auth/v1/.well-known/jwks.json`), sin necesidad de un secreto compartido. En el primer request autenticado de un usuario nuevo, se crea automáticamente su perfil de negocio en Mongo con rol `CUSTOMER`. Tres modos:
- `requireAuth`: bloquea si no hay token válido.
- `optionalAuth`: intenta verificar el token si viene, pero nunca bloquea — permite que invitados y usuarios logueados compartan el mismo endpoint (ej. crear un pedido).
- `requireRole(...roles)`: exige uno de los roles indicados.

### `users` — Perfiles y roles
CRUD mínimo sobre el perfil reflejado en Mongo. Cada usuario puede actualizar su nombre y teléfono. Un `ADMIN` puede listar usuarios y cambiar el rol de cualquiera excepto el suyo (para no quedarse sin acceso), desde la pantalla **Usuarios** del frontend.

### `reviews` — Reseñas y calificación (RF20)
El cliente dueño o el invitado con su credencial califica (1 a 5 estrellas y comentario opcional) un pedido `DELIVERED`, una sola vez. El personal ve todas las reseñas y el promedio en la pantalla **Reseñas**.

### `identity` — Consulta de DNI (RF12)
`GET /identity/dni/{dni}` devuelve el nombre de la persona para autocompletar el checkout del invitado o el perfil del cliente. La consulta la hace siempre el backend. Con `DECOLECTA_TOKEN` consulta la API de Decolecta. **Sin token usa un proveedor simulado**: los DNIs de prueba son `12345678`, `45678912`, `70123456` y `87654321`; `99999999` simula una caída del proveedor (502). Para cambiar de servicio basta con implementar la interfaz `DniProvider` (`backend/src/modules/identity/dni.provider.ts`). Tiene un límite de consultas por IP para evitar la enumeración de documentos, y el DNI no se guarda ni aparece en los registros.

### `categories` — Categorías del menú
CRUD con slug automático y soft delete. Lectura **pública** (sin login) para que cualquiera pueda ver la carta escaneando el QR de una mesa. El campo `order` define el orden manual de aparición en el menú.

### `products` — Productos del menú
CRUD con soft delete. Lectura pública. Incluye control de stock **opcional** (`stock: null` = sin límite, ej. una bebida que siempre se puede preparar) y un endpoint dedicado para marcar disponibilidad rápida ("se acabó el producto X") sin tocar el resto de sus datos.

### `tables` — Mesas
CRUD de mesas (solo `ADMIN`). Cada mesa tiene un estado `FREE`/`OCCUPIED` que se actualiza automáticamente según haya o no pedidos activos sobre ella. Lectura por id **pública** (necesaria para que el QR funcione sin login) y un endpoint que genera el **QR en PNG** apuntando a `{FRONTEND_URL}/carta?mesa={id}`.

### `orders` — Pedidos (el módulo central)
Creación de pedidos con o sin sesión iniciada (exige `guestName` si no hay login), cálculo de subtotal/descuento/total, aplicación opcional de un cupón, control transaccional de stock, y una **máquina de estados finita (FSM)** para el ciclo de vida:

```
PENDING → CONFIRMED → PREPARING → READY → DELIVERED
   ↓           ↓            ↓
CANCELLED ─────┴────────────┘
   ↓
REFUNDED ← (también desde DELIVERED)
```

**Método de pago (RF18).** Al confirmar un pedido (`action: confirm`) el staff debe enviar `paymentMethod` (`CASH`, `CARD`, `YAPE` o `PLIN`). Se guarda en `order.payment` junto con la fecha y quién lo registró. No se almacenan datos de tarjeta.

Todo el avance de estado pasa por **un solo endpoint** (`PATCH /orders/{id}/status`) con la acción en el body, no una ruta por transición. Ver detalle de permisos por acción en la tabla de endpoints más abajo, y el flujo completo en [`docs/FLUJO_Y_MEJORA.md`](docs/FLUJO_Y_MEJORA.md).

**Acceso a un pedido.** El id del pedido no es una autorización. Solo pueden consultar o cancelar un pedido:
- el personal (`STAFF`/`ADMIN`), que recibe el pedido completo;
- el cliente autenticado dueño del pedido;
- el invitado que presente la credencial `guestAccessToken` en el header `X-Order-Token`. El backend genera esa credencial aleatoria al crear el pedido, la devuelve **una sola vez** y guarda solo su hash SHA-256. El frontend la guarda en el `localStorage` del navegador donde se hizo el pedido, así que el enlace `/pedido/{id}` abierto en otro navegador o en incógnito no muestra nada.

Cualquier otro caso recibe `404` sin revelar si el pedido existe. El cliente y el invitado reciben una vista mínima (sin datos del cliente ni internos) con `Cache-Control: no-store`. Los pedidos creados antes de este cambio no tienen credencial: sus invitados ya no pueden consultarlos por enlace y deben pedir ayuda al personal.

**Vencimiento (RF19).** Al crearse, cada pedido recibe `expiresAt = ahora + ORDER_PENDING_TIMEOUT_MINUTES`. Si sigue `PENDING` al vencer, se cancela con `actorType: SYSTEM`, se devuelve su stock y se libera la mesa. Lo ejecuta `POST /maintenance/run`, que el workflow **Order Maintenance** llama cada 10 minutos. Además, el listado del personal (`GET /orders`) vence los pedidos atrasados antes de responder, por si GitHub demora la ejecución programada.

**Avisos y notificaciones.** El broadcast de Supabase Realtime y la notificación al cliente se envían después de responder, con hasta 3 intentos. Si todos fallan, el error se registra en el log (id del pedido y tipo de evento) y el evento queda en la colección `failedevents`. El mantenimiento programado lo reintenta (máximo 5 intentos) sin duplicar notificaciones.

**Límites de uso.** Toda la API tiene un límite de solicitudes por IP y la creación de pedidos uno más estricto (`429 Demasiadas solicitudes`). El contador se guarda en MongoDB (colección `rate_limits`, con TTL) para que funcione entre las instancias serverless de Vercel. Cada pedido acepta como máximo 30 productos distintos y 50 unidades por producto.

### `loyalty` — Fidelización (puntos y cupones)
- Configuración de la tasa de conversión (`pointsPerCurrencyUnit`, cuántos puntos se ganan por unidad monetaria gastada).
- Ledger de puntos append-only (nunca se edita ni borra un movimiento, solo se agregan nuevos) con una validación central: **el saldo nunca puede quedar negativo**.
- Catálogo de recompensas canjeables por puntos (`CouponTemplate`) y los cupones ya canjeados por cada cliente (`Coupon`).
- Los puntos se otorgan automáticamente al `deliver` un pedido (solo si tiene cliente autenticado) y se revierten al `refund` — si el cliente ya gastó parte de esos puntos, se descuentan solo los que le quedan: el reembolso nunca se bloquea ni deja el saldo negativo.
- Al cancelar un pedido (a mano o por vencimiento), el cupón aplicado vuelve a estar disponible con su fecha de vencimiento original. Un reembolso no lo devuelve.

### `notifications` — Notificaciones al cliente
Feed de notificaciones por usuario (no hay notificaciones "para todo el staff" — para eso ya alcanza con filtrar `GET /orders?status=PENDING`). Cada cambio de estado de un pedido genera una notificación automática para el cliente dueño del pedido.

---

## Diccionario de campos

### `User`
| Campo | Tipo | Descripción |
|---|---|---|
| `_id` | ObjectId | Id interno de Mongo |
| `supabaseUserId` | string | Id del usuario en Supabase Auth (vínculo entre ambos sistemas) |
| `email` | string | Correo (en minúsculas) |
| `name` | string | Nombre, vacío por defecto |
| `phone` | string | Teléfono, vacío por defecto |
| `role` | `CUSTOMER` \| `STAFF` \| `ADMIN` | Rol de negocio (no viene de Supabase, vive solo en Mongo) |
| `isActive` | boolean | Si es `false`, no puede autenticarse |

### `Category`
| Campo | Tipo | Descripción |
|---|---|---|
| `name` | string | Nombre, único |
| `slug` | string | Generado automáticamente a partir de `name` |
| `order` | number | Orden manual de aparición en el menú (default `0`, desempata alfabéticamente) |
| `imageUrl` | string | Imagen de su pestaña en la carta, opcional. Sin ella se usa la foto de uno de sus productos |
| `isActive` | boolean | Soft delete |

### `Product`
| Campo | Tipo | Descripción |
|---|---|---|
| `name` | string | Nombre del producto |
| `description` | string | Descripción, opcional |
| `price` | number | Precio unitario |
| `compareAtPrice` | number \| `null` | Precio antes del descuento, opcional. Debe ser mayor que `price`; solo se muestra tachado, no afecta el cobro |
| `isPromo` | boolean | Destaca el producto como "Promo del día" |
| `order` | number \| `null` | Posición en la carta, opcional: primero los que tienen una (de menor a mayor), luego las promos y después por categoría |
| `imageUrl` | string | Imagen, opcional: URL completa o `/images/{id}` si se subió desde el panel |
| `category` | ObjectId → `Category` | Categoría a la que pertenece |
| `stock` | number \| `null` | `null` = sin control de stock (se prepara siempre); número = unidades disponibles hoy |
| `isAvailable` | boolean | Disponibilidad rápida ("se acabó por hoy") sin tocar el resto de los datos |
| `isActive` | boolean | Soft delete |

### `Table` (mesa)
| Campo | Tipo | Descripción |
|---|---|---|
| `number` | number | Número de mesa, único |
| `capacity` | number | Capacidad de personas (default `4`) |
| `status` | `FREE` \| `OCCUPIED` | Se actualiza solo según haya pedidos activos sobre la mesa |
| `isActive` | boolean | Soft delete |

### `Order` (pedido)
| Campo | Tipo | Descripción |
|---|---|---|
| `customer` | ObjectId → `User` \| `null` | `null` si es un pedido de invitado |
| `guestName` | string | Obligatorio si no hay `customer` |
| `guestPhone` | string | Opcional, solo para invitados |
| `type` | `DINE_IN` \| `TAKEAWAY` | Tipo de pedido |
| `table` | ObjectId → `Table` \| `null` | Obligatorio si `type = DINE_IN` |
| `items` | `OrderItem[]` | Ver tabla siguiente |
| `subtotal` | number | Suma de los `items` antes de descuento |
| `discount` | number | Monto descontado por el cupón aplicado, si hubo |
| `appliedCoupon` | ObjectId → `Coupon` \| `null` | Cupón usado en este pedido |
| `total` | number | `subtotal - discount` |
| `pointsEarned` | number | Puntos otorgados al cliente cuando el pedido llegó a `DELIVERED` |
| `status` | ver FSM arriba | Estado actual |
| `statusHistory` | `OrderHistoryEntry[]` | Auditoría de cada cambio de estado |
| `notes` | string | Notas del cliente al crear el pedido (máx. 300 caracteres) |
| `guestAccessTokenHash` | string \| `null` | Hash SHA-256 de la credencial del invitado. Nunca se devuelve en las respuestas |
| `expiresAt` | Date \| `null` | Fecha límite para atender el pedido mientras está `PENDING` |
| `payment` | `{ method, registeredAt, registeredBy }` | Método de pago (`CASH`/`CARD`/`YAPE`/`PLIN`) registrado por el staff al confirmar |

**`OrderItem`** (snapshot del producto al momento de la compra, no cambia si el producto cambia después):
| Campo | Tipo | Descripción |
|---|---|---|
| `product` | ObjectId → `Product` | Referencia al producto |
| `productName` | string | Nombre del producto al momento de la compra |
| `unitPrice` | number | Precio unitario al momento de la compra |
| `quantity` | number | Cantidad pedida |
| `subtotal` | number | `unitPrice × quantity` |

**`OrderHistoryEntry`**:
| Campo | Tipo | Descripción |
|---|---|---|
| `status` | string | Estado al que se transicionó |
| `date` | Date | Cuándo ocurrió |
| `comment` | string | Comentario opcional de quien hizo la transición |
| `updatedBy` | ObjectId → `User` \| `null` | Quién la ejecutó (`null` si fue un invitado o el sistema) |
| `actorType` | `ADMIN` \| `STAFF` \| `CUSTOMER` \| `GUEST` \| `SYSTEM` | Tipo de actor que hizo el cambio |

### `CouponTemplate` (recompensa canjeable)
| Campo | Tipo | Descripción |
|---|---|---|
| `name` | string | Nombre de la recompensa |
| `pointsCost` | number | Puntos necesarios para canjearla |
| `discountType` | `PERCENTAGE` \| `FIXED_AMOUNT` | Tipo de descuento |
| `discountValue` | number | Porcentaje o monto fijo, según `discountType` |
| `validityDays` | number | Días de validez del cupón una vez canjeado (default `30`) |
| `isActive` | boolean | Soft delete |

### `Coupon` (instancia canjeada por un cliente)
| Campo | Tipo | Descripción |
|---|---|---|
| `customer` | ObjectId → `User` | Dueño del cupón |
| `template` | ObjectId → `CouponTemplate` | Recompensa de la que proviene |
| `uniqueCode` | string | Código único a enviar en `couponCode` al crear un pedido |
| `status` | `AVAILABLE` \| `USED` \| `EXPIRED` | `EXPIRED` se marca de forma perezosa al leer, si ya venció |
| `expiresAt` | Date | Fecha de expiración |
| `usedAt` | Date \| `null` | Cuándo se usó |
| `usedInOrder` | ObjectId → `Order` \| `null` | En qué pedido se aplicó |

### `PointsLedgerEntry` (movimiento del ledger de puntos)
| Campo | Tipo | Descripción |
|---|---|---|
| `customer` | ObjectId → `User` | Cliente dueño del movimiento |
| `type` | `PURCHASE_ACCRUAL` \| `COUPON_REDEMPTION` \| `ADMIN_ADJUSTMENT` | Origen del movimiento |
| `amount` | number | Positivo suma, negativo resta |
| `resultingBalance` | number | Saldo total después de este movimiento (nunca negativo) |
| `order` | ObjectId → `Order` \| `null` | Pedido relacionado, si aplica |
| `description` | string | Descripción legible del movimiento |

### `LoyaltyConfig`
| Campo | Tipo | Descripción |
|---|---|---|
| `pointsPerCurrencyUnit` | number | Puntos otorgados por cada unidad monetaria del `total` del pedido (default `1`) |

### `Review` (reseña)
| Campo | Tipo | Descripción |
|---|---|---|
| `order` | ObjectId → `Order` | Pedido calificado (único: una reseña por pedido) |
| `customer` | ObjectId → `User` \| `null` | Cliente dueño, o `null` si fue un invitado |
| `guestName` | string | Nombre del invitado, si aplica |
| `rating` | number | Calificación de 1 a 5 |
| `comment` | string | Comentario opcional (máx. 500 caracteres) |

### `Notification`
| Campo | Tipo | Descripción |
|---|---|---|
| `user` | ObjectId → `User` | Destinatario |
| `type` | `ORDER_UPDATED` \| `NEW_ORDER` \| `COUPON_EARNED` \| `SYSTEM` | Tipo de notificación |
| `title` | string | Título corto |
| `message` | string | Mensaje completo |
| `order` | ObjectId → `Order` \| `null` | Pedido relacionado, si aplica |
| `isRead` | boolean | Si ya fue leída |

---

## Lista de endpoints

Todos bajo el prefijo `/api/v1`, salvo `/health` y `/api/docs`. Formato de respuesta uniforme en toda la API: `{ success, data, message }` en éxito, `{ success, error: { message, details? } }` en error.

### Salud y documentación
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/health` | Pública | Estado del servicio y de la conexión a MongoDB |
| GET | `/api/docs` | Pública | Swagger UI (o el JSON del spec con `Accept: application/json`) |

### Categorías (`/categories`)
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/categories` | Pública | Listar categorías activas |
| GET | `/categories/{id}` | Pública | Obtener una categoría |
| POST | `/categories` | ADMIN | Crear categoría. Si había una eliminada con ese nombre, la recupera |
| PATCH | `/categories/{id}` | ADMIN | Actualizar categoría |
| DELETE | `/categories/{id}` | ADMIN | Eliminar (soft delete) |

### Productos (`/products`)
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/products` | Pública | Listar productos activos (`?category=<id>` opcional) |
| GET | `/products/{id}` | Pública | Obtener un producto |
| POST | `/products` | ADMIN | Crear producto |
| PATCH | `/products/{id}` | ADMIN | Actualizar producto |
| PATCH | `/products/{id}/availability` | STAFF o ADMIN | Cambiar disponibilidad rápida |
| DELETE | `/products/{id}` | ADMIN | Eliminar (soft delete) |
| POST | `/images` | ADMIN | Subir la imagen de un producto o categoría (JPG, PNG o WebP, máx. 1 MB; se guarda en MongoDB) |
| GET | `/images/{id}` | Pública | Obtener una imagen subida |

### Usuarios (`/users`)
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/users/me` | Cualquier autenticado | Perfil propio |
| PATCH | `/users/me` | Cualquier autenticado | Actualizar nombre y teléfono propios |
| GET | `/users` | ADMIN | Listar todos los usuarios |
| PATCH | `/users/{id}/role` | ADMIN | Cambiar el rol de un usuario |

### Mesas (`/tables`)
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/tables` | STAFF o ADMIN | Listar mesas activas |
| GET | `/tables/{id}` | Pública | Obtener una mesa (usado por el QR) |
| GET | `/tables/{id}/qr` | ADMIN | Descargar el QR de la mesa (PNG) |
| POST | `/tables` | ADMIN | Crear mesa. Si había una eliminada con ese número, la recupera (mismo QR) |
| PATCH | `/tables/{id}` | ADMIN | Actualizar mesa |
| DELETE | `/tables/{id}` | ADMIN | Eliminar (soft delete) |

### Pedidos (`/orders`)
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| POST | `/orders` | Opcional | Crear pedido (con o sin sesión). A los invitados les devuelve `guestAccessToken` |
| GET | `/orders` | STAFF o ADMIN | Listar pedidos (`?status=<estado>` opcional) |
| GET | `/orders/me` | Cualquier autenticado | Listar mis pedidos, del más reciente al más antiguo, paginado (`page`, `limit`). No incluye los hechos como invitado |
| GET | `/orders/wait-estimate` | Pública | Estimación de tiempo de espera actual |
| GET | `/orders/{id}` | STAFF/ADMIN, cliente dueño o invitado con `X-Order-Token` | Obtener un pedido |
| PATCH | `/orders/{id}/status` | Depende de la `action` (ver abajo) | Único endpoint para toda la FSM |
| POST | `/orders/{id}/review` | Cliente dueño o invitado con `X-Order-Token` | Calificar un pedido entregado |

Permisos por `action` en `PATCH /orders/{id}/status`:

| `action` | Transición | Quién puede |
|---|---|---|
| `confirm` | `PENDING → CONFIRMED` (exige `paymentMethod`) | STAFF o ADMIN |
| `prepare` | `CONFIRMED → PREPARING` | STAFF o ADMIN |
| `markReady` | `PREPARING → READY` | STAFF o ADMIN |
| `deliver` | `READY → DELIVERED` (otorga puntos) | STAFF o ADMIN |
| `refund` | `DELIVERED`/`CANCELLED → REFUNDED` (revierte puntos) | Solo ADMIN |
| `cancel` | `PENDING`/`CONFIRMED`/`PREPARING → CANCELLED` | STAFF/ADMIN en cualquiera de esos 3 estados; el dueño autenticado o el invitado con `X-Order-Token` válido **solo** mientras sigue `PENDING` |

### Fidelización (`/loyalty`)
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/loyalty/config` | Pública | Ver configuración de puntos |
| PATCH | `/loyalty/config` | ADMIN | Actualizar tasa de conversión |
| GET | `/loyalty/points/me` | Cualquier autenticado | Saldo de puntos propio |
| GET | `/loyalty/points/me/history` | Cualquier autenticado | Historial de movimientos propio |
| POST | `/loyalty/points/{id}/adjust` | ADMIN | Ajuste manual de puntos de un usuario |
| GET | `/loyalty/coupon-templates` | Cualquier autenticado | Listar recompensas canjeables |
| POST | `/loyalty/coupon-templates` | ADMIN | Crear recompensa |
| PATCH | `/loyalty/coupon-templates/{id}` | ADMIN | Actualizar recompensa |
| DELETE | `/loyalty/coupon-templates/{id}` | ADMIN | Eliminar (soft delete) |
| GET | `/loyalty/coupons/me` | Cualquier autenticado | Listar mis cupones |
| POST | `/loyalty/coupons/redeem` | Cualquier autenticado | Canjear puntos por un cupón |

### Notificaciones (`/notifications`)
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/notifications/me` | Cualquier autenticado | Listar mis notificaciones |
| GET | `/notifications/me/unread-count` | Cualquier autenticado | Cantidad de no leídas (para la campanita) |
| PATCH | `/notifications/{id}/read` | Cualquier autenticado | Marcar una como leída |
| PATCH | `/notifications/read-all` | Cualquier autenticado | Marcar todas como leídas |

### Reseñas (`/reviews`)
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/reviews` | STAFF o ADMIN | Listar reseñas con el promedio |

### Identidad (`/identity`)
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| GET | `/identity/dni/{dni}` | Pública (con límite por IP) | Consultar nombre por DNI (Decolecta, o simulado si no hay token) |

### Mantenimiento (`/maintenance`)
| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| POST | `/maintenance/run` | `Authorization: Bearer <CRON_SECRET>` | Cancela pedidos vencidos y reintenta eventos fallidos |

---

## Más documentación

- [`docs/FLUJO_Y_MEJORA.md`](docs/FLUJO_Y_MEJORA.md) — cómo interactúan los módulos entre sí, el flujo completo de un pedido de punta a punta, y el detalle técnico de la mejora/innovación del proyecto (notificaciones en tiempo real + estimación de espera).
