# Cambios al informe Avance 3 (puntos 14 a 18)

Revisión del documento `Avance3_Integrador_OrderFast.docx` contra el código actual del repositorio. Solo cubre los puntos 14 a 18.

Cada cambio indica:
- **Ubicación**: sección y lugar exacto dentro del documento.
- **Dice**: texto actual del informe.
- **Debe decir**: texto que lo reemplaza.
- **Motivo**: qué hay hoy en el sistema.

Prioridad:
- **[Obligatorio]**: el informe contradice el sistema actual. Un evaluador que lo compare con la aplicación encontraría la diferencia.
- **[Recomendado]**: el informe no es falso, pero queda incompleto frente a lo implementado.

Numeración usada (según los títulos del documento): 14 Diseño de interfaces · 15 Especificaciones de los casos de uso · 16 Diagramas de análisis del sistema · 17 Estructura del software · 18 Diagramas de modelo de datos.

> Nota general: el índice del documento termina en «14.4 Panel de atención». Los puntos 15 a 18 existen en el cuerpo, pero no aparecen en el índice. En Word: clic derecho sobre el índice → **Actualizar campo** → **Actualizar toda la tabla**.

---

## 14. Diseño de interfaces

### 14.2 Carrito del pedido — [Obligatorio]

**Dice:**
> El botón de continuar lleva al paso de confirmación, donde el invitado indica únicamente su nombre.

**Debe decir:**
> El botón de continuar lleva al paso de confirmación, donde el invitado indica su nombre (puede autocompletarlo ingresando su DNI) y, de forma opcional, su teléfono. El cliente registrado no necesita indicar sus datos y puede aplicar uno de sus cupones disponibles; el descuento se muestra antes de confirmar y el total definitivo lo calcula el servidor.

**Motivo:** el checkout ahora tiene la consulta de DNI (RF12), el teléfono opcional y el selector de cupón para clientes registrados (RF11).

### 14.3 Seguimiento del pedido — [Obligatorio]

**Dice:**
> Una vez registrado el pedido, el comensal accede a esta pantalla mediante su identificador. Muestra el estado actual, el detalle de los productos con su importe, el total calculado por el servidor y el historial de cambios de estado con la hora de cada transición. La pantalla se actualiza automáticamente conforme el personal hace avanzar el pedido.

**Debe decir:**
> Una vez registrado el pedido, el comensal es dirigido a esta pantalla. El acceso no depende solo del identificador del pedido: el invitado lo consulta con una credencial que el sistema le entrega al crear el pedido y que queda guardada en su navegador, y el cliente registrado lo consulta con su sesión. Por eso, el mismo enlace abierto en otro navegador o en una ventana de incógnito no muestra el pedido. La pantalla muestra el estado actual, el detalle de los productos con su importe, el descuento aplicado, el total calculado por el servidor, el método de pago registrado y el historial de cambios de estado con la hora de cada transición. Mientras el pedido está pendiente, el comensal puede cancelarlo; una vez entregado, puede calificarlo con estrellas y un comentario. La pantalla se actualiza automáticamente conforme el personal hace avanzar el pedido.

**Motivo:** desde la corrección de los hallazgos H01 y H02 de la auditoría, el identificador del pedido ya no da acceso por sí solo. También se agregaron la cancelación propia (HU16), el método de pago (RF18) y la calificación (RF20).

**Captura (recomendado):** la imagen de este punto muestra un pedido pendiente sin el botón «Cancelar pedido», que hoy sí aparece en ese estado. Conviene reemplazarla por una captura actual.

### 14.4 Panel de atención (diseño propuesto) — [Recomendado]

**Dice:**
> Cada tarjeta muestra el identificador, el origen del pedido (mesa o para llevar), su detalle, el importe y la única acción válida para su estado actual.

**Debe decir:**
> Cada tarjeta muestra el identificador, el origen del pedido (mesa o para llevar), su detalle, el importe, el método de pago y las acciones válidas para su estado actual. Al confirmar un pedido, el personal selecciona el método de pago (efectivo, tarjeta, Yape o Plin).

**Agregar al final del punto:**
> En la versión actual, el panel se implementó como una lista con filtros por estado (pendientes, confirmados, preparando, listos y todos), que conserva la misma información y acciones del diseño propuesto.

**Motivo:** en los estados pendiente, confirmado y preparando también está disponible «Cancelar», así que no es una única acción. Además, «Confirmar» registra el método de pago (RF18). Lo implementado es una tabla con filtros, no columnas.

### 14.5 Otras pantallas (nuevo subpunto) — [Recomendado]

**Agregar después del 14.4:**
> **14.5. Otras pantallas.** La aplicación incluye además las siguientes pantallas:
> - **Mi cuenta**, para el cliente registrado: datos personales con autocompletado por DNI, saldo e historial de puntos, canje de recompensas y cupones obtenidos.
> - **Notificaciones**, con el contador de no leídas en el encabezado.
> - **Reseñas**, para el personal.
> - **Administración**: productos, categorías, mesas, usuarios y roles, y fidelización (tasa de puntos y recompensas).

**Motivo:** son las pantallas de los CUS08 a CUS12, que hoy existen en el frontend.

---

## 15. Especificaciones de los casos de uso

### Corrección transversal: código 400 → 422 — [Obligatorio]

La API responde **422** (no 400) a todos los errores de validación. Cambiar en:

| Caso | Flujo alternativo | Dice | Debe decir |
|---|---|---|---|
| CUS03 | 3a | «el sistema responde 400 con el detalle de la validación» | «el sistema responde 422 con el detalle de la validación» |
| CUS04 | 5b | «el sistema responde 400 indicando que el campo table es obligatorio» | «el sistema responde 422 indicando que el campo table es obligatorio» |
| CUS12 | 5a | «el sistema responde 400 con el detalle de la validación» | «el sistema responde 422 con el detalle de la validación» |

**Motivo:** el middleware `validate` lanza `ValidationError`, cuyo código es 422 (`backend/src/shared/errors/AppError.ts`).

### CUS04 – Crear pedido — [Obligatorio]

**Requerimientos — Dice:** `RF08, RF09, RF14, RF15, RF16, RF17`
**Debe decir:** `RF08, RF09, RF11, RF12, RF14, RF15, RF16, RF17, RF19`

**Postcondición — Dice:**
> El pedido queda registrado en PENDING, el stock se descuenta, la mesa queda ocupada y el staff recibe la alerta en tiempo real.

**Debe decir:**
> El pedido queda registrado en PENDING con una fecha límite de atención; el stock se descuenta, la mesa queda ocupada, el staff recibe la alerta en tiempo real y, si es un invitado, recibe la credencial para consultar su pedido.

**Flujo básico, paso 3 — Dice:**
> 3.El comensal indica su nombre si no inició sesión y confirma el pedido.

**Debe decir:**
> 3.El comensal indica su nombre si no inició sesión (puede autocompletarlo ingresando su DNI, que el sistema consulta mediante GET /api/v1/identity/dni/:dni) y confirma el pedido.

**Flujo básico, paso 8 — Dice:**
> 8.Dentro de una transacción, el sistema descuenta el stock, crea el pedido en PENDING con su primer registro de historial y marca la mesa como OCCUPIED.

**Debe decir:**
> 8.Dentro de una transacción, el sistema descuenta el stock, crea el pedido en PENDING con su primer registro de historial y su fecha de vencimiento (expiresAt), y marca la mesa como OCCUPIED. Si es un pedido de invitado, genera una credencial aleatoria y guarda solo su hash.

**Flujo básico, paso 10 — Dice:**
> 10.El sistema devuelve el pedido creado (201) y el frontend redirige a la pantalla de seguimiento.

**Debe decir:**
> 10.El sistema devuelve el pedido creado (201) junto con la credencial del invitado. El frontend guarda la credencial en el navegador y redirige a la pantalla de seguimiento.

**Flujo alternativo 3a — Dice:**
> 3a.El cliente inició sesión: el pedido se liga a su cuenta y puede ingresar un código de cupón.

**Debe decir:**
> 3a.El cliente inició sesión: el pedido se liga a su cuenta y puede elegir uno de sus cupones disponibles.

**Flujos alternativos — Agregar al final:**
> 5c.Se supera el límite de pedidos permitidos en el periodo: el sistema responde 429 «Demasiadas solicitudes».
> 5d.El pedido supera 30 productos distintos o 50 unidades de un producto: el sistema responde 422.
> 8b.El pedido no se confirma antes de su fecha límite: el sistema lo cancela automáticamente y reintegra el stock (RF19).

### CUS05 – Consultar estado de pedido — [Obligatorio]

**Requerimientos — Dice:** `RF08, RF13`
**Debe decir:** `RF08, RF13, RF20`

**Descripción — Dice:**
> El comensal sigue el avance de su pedido con su identificador.

**Debe decir:**
> El comensal sigue el avance de su pedido. El acceso requiere ser el cliente dueño del pedido, el invitado que lo creó (con su credencial) o el personal.

**Flujo básico, paso 2 — Dice:**
> 2.El frontend solicita GET /api/v1/orders/:id.

**Debe decir:**
> 2.El frontend solicita GET /api/v1/orders/:id enviando el token de sesión o, si es invitado, su credencial en el encabezado X-Order-Token.

**Flujo básico, paso 3 — Dice:**
> 3.El sistema obtiene el pedido con su mesa, cliente y productos.

**Debe decir:**
> 3.El sistema obtiene el pedido y verifica que el solicitante sea el dueño, el invitado con credencial válida o el personal. Al comensal le devuelve una vista reducida, sin los datos del cliente.

**Flujo alternativo 3a — Dice:**
> 3a.El pedido no existe: el sistema responde 404 «Pedido no encontrado».

**Debe decir:**
> 3a.El pedido no existe o el solicitante no tiene acceso a él (por ejemplo, abre el enlace en otro navegador): el sistema responde 404 «Pedido no encontrado», sin revelar si el pedido existe.

**Flujos alternativos — Agregar al final:**
> 4b.El pedido está en DELIVERED: se muestra el formulario para calificarlo con 1 a 5 estrellas y un comentario (POST /api/v1/orders/:id/review). Solo se permite una calificación por pedido.

### CUS06 – Cambiar estado de pedido — [Obligatorio]

**Actor — Dice:** `Staff, Administrador (y Cliente solo para cancelar)`
**Debe decir:** `Staff, Administrador (Cliente o Invitado solo para cancelar; Sistema para la cancelación automática)`

**Requerimientos — Dice:** `RF08, RF09, RF10, RF13, RF16`
**Debe decir:** `RF08, RF09, RF10, RF13, RF16, RF18, RF19`

**Flujo básico, paso 3 — Dice:**
> 3.El frontend envía PATCH /api/v1/orders/:id/status con la acción y un comentario opcional.

**Debe decir:**
> 3.El frontend envía PATCH /api/v1/orders/:id/status con la acción y un comentario opcional. Al confirmar, el staff elige además el método de pago (efectivo, tarjeta, Yape o Plin).

**Flujo básico, paso 6 — Dice:**
> 6.Dentro de una transacción, el sistema aplica los efectos: al entregar acredita puntos al cliente registrado; al cerrar el pedido libera la mesa si no tiene otros pedidos activos.

**Debe decir:**
> 6.Dentro de una transacción, el sistema aplica los efectos: al confirmar registra el método de pago con la fecha y el responsable; al entregar acredita puntos al cliente registrado; al cerrar el pedido libera la mesa si no tiene otros pedidos activos.

**Flujo básico, paso 9 — Dice:**
> 9.El panel mueve la tarjeta a la columna del nuevo estado.

**Debe decir:**
> 9.El panel actualiza el pedido con su nuevo estado.

**Flujo alternativo 2b — Dice:**
> 2b.El cliente cancela su propio pedido: solo se permite en PENDING; en otro estado el sistema responde 422.

**Debe decir:**
> 2b.El cliente o el invitado (con su credencial) cancela su propio pedido: solo se permite en PENDING; en otro estado el sistema responde 422. Si quien intenta cancelar no es el dueño del pedido, el sistema responde 404 y no modifica el estado ni el stock.

**Flujos alternativos — Agregar al final:**
> 2d.Cancelación automática: el sistema cancela los pedidos que siguen en PENDING después de su fecha límite, reintegra el stock y registra la transición con actor SYSTEM.
> 3a.Confirmación sin método de pago: el sistema responde 422 «Debes indicar el método de pago al confirmar el pedido».
> 6a.Dos operaciones modifican el mismo pedido a la vez: solo una se aplica; la otra recibe 409 o 422 y el stock se reintegra una sola vez.

### CUS08 – Ver saldo de puntos — [Recomendado]

**Flujo básico, paso 1 — Dice:**
> 1.El cliente ingresa a la sección de puntos.

**Debe decir:**
> 1.El cliente ingresa a «Mi cuenta».

### CUS09 – Canjear cupón — [Recomendado]

**Flujo básico, paso 1 — Dice:**
> 1.El cliente consulta las recompensas disponibles (GET /api/v1/loyalty/coupon-templates).

**Debe decir:**
> 1.En «Mi cuenta», el cliente consulta las recompensas disponibles (GET /api/v1/loyalty/coupon-templates).

### CUS12 – Gestionar rol de usuario — [Obligatorio]

**Flujo básico, paso 1 — Dice:**
> 1.El administrador abre la lista de usuarios (GET /api/v1/users).

**Debe decir:**
> 1.El administrador abre la pantalla «Usuarios» (GET /api/v1/users).

**Flujos alternativos — Agregar al final:**
> 2a.El administrador intenta cambiar su propio rol: el sistema responde 422 «No puedes cambiar tu propio rol» (evita que el único administrador pierda el acceso).

---

## 16. Diagramas de análisis del sistema

### 16.1 Arquitectura del sistema — tabla de niveles — [Obligatorio]

| Fila | Dice | Debe decir |
|---|---|---|
| Presentación | «Carta, carrito, confirmación, seguimiento, panel de atención y administración de la carta y las mesas.» | «Carta, carrito, confirmación, seguimiento, mi cuenta, notificaciones, panel de atención, reseñas y administración de la carta, las mesas, los usuarios y la fidelización.» |
| Aplicación | «Autenticación y autorización, validación, reglas de negocio y documentación en /api/docs.» | «Autenticación y autorización por rol y por pedido, validación, limitación de solicitudes, reglas de negocio y documentación en /api/docs.» |
| Datos | «Persistencia de las 10 colecciones del sistema (punto 18).» | «Persistencia de las 13 colecciones del sistema (punto 18).» |
| Servicios externos | «Emisión de tokens y difusión de eventos de pedidos al staff y al comensal.» | «Emisión de tokens y difusión de eventos de pedidos al staff y al comensal. Consulta de DNI mediante un proveedor externo (en esta versión, un proveedor simulado). Tarea programada en GitHub Actions para el mantenimiento de pedidos.» |

**Párrafo posterior a la tabla — Dice:**
> Las tareas posteriores a la respuesta (eventos en tiempo real y notificaciones) se ejecutan con waitUntil de Vercel, sin procesos en segundo plano.

**Debe decir:**
> Las tareas posteriores a la respuesta (eventos en tiempo real y notificaciones) se ejecutan con waitUntil de Vercel, con hasta tres intentos. Si todos fallan, el error se registra y el evento se guarda para reintentarlo después. Una tarea programada (GitHub Actions, cada 10 minutos) invoca POST /api/v1/maintenance/run para cancelar los pedidos vencidos y reintentar esos eventos.

### 16.1 Arquitectura del sistema — diagrama — [Recomendado]

En el diagrama:
- La flecha «genera QR (PNG)» parece salir de Supabase Realtime hacia «Librería qrcode». Debe ir directamente de **Services** a **Librería qrcode**.
- Agregar el nodo **Proveedor DNI (simulado)**, conectado desde Services con la etiqueta «consulta DNI».
- Agregar el nodo **GitHub Actions (cron)**, conectado hacia Middlewares con la etiqueta «POST /maintenance/run».
- En el bloque Middlewares, agregar «rate limit».
- En la etiqueta de la flecha del frontend, agregar «X-Order-Token (invitado)» debajo de «Authorization: Bearer JWT».

### 16.2 Realización de los casos de uso — párrafo bajo la tabla — [Obligatorio]

**Dice:**
> Las realizaciones R07, R08 y R09 están implementadas en la API; sus pantallas en el frontend quedan pendientes, por lo que en esos diagramas el participante de interfaz figura como «Frontend».

**Debe decir:**
> Las realizaciones R07, R08 y R09 cuentan con sus pantallas en el frontend: «Mi cuenta» (AccountPage), «Notificaciones» (NotificationsPage) y «Usuarios» (UsersAdminPage).

**Diagramas R07, R08 y R09:** cambiar el participante «Frontend» por **AccountPage**, **NotificationsPage** y **UsersAdminPage**, respectivamente.

### R03 – Crear pedido (diagrama de secuencia y de comunicación) — [Obligatorio]

- **Mensaje 14** «Order.create(status = PENDING)» → «Order.create(status = PENDING, expiresAt, hash de la credencial)».
- **Antes del mensaje 12**, agregar un mensaje reflexivo en order.service: «Genera credencial del invitado (guestAccessToken)».
- **Mensaje 19** «201 pedido creado» → «201 pedido creado + guestAccessToken».
- **Entre los mensajes 19 y 20**, agregar un mensaje reflexivo en CheckoutPage: «Guarda la credencial en el navegador».
- **Mensaje 5** «Ingresa su nombre y confirma» → «Ingresa su nombre (o lo autocompleta con su DNI) y confirma».

Aplicar los mismos cambios en el diagrama de comunicación de R03.

### R04 – Consultar estado de pedido (diagrama de secuencia y de comunicación) — [Obligatorio]

Es el flujo que corrigió la auditoría (H01). El diagrama actual describe la versión vulnerable:
- **Mensaje 2** «GET /orders/:id» → «GET /orders/:id (token de sesión o X-Order-Token)».
- **Mensaje 3** «getOrderById(id)» → «getOrderById(id, actor)».
- **Mensaje 4** «findById().populate(table, customer, items.product)» → «findById() y verifica acceso (dueño, invitado con credencial o staff)».
- **Mensaje 7** «200 pedido» → «200 vista del pedido (sin datos del cliente)».
- **Guarda del alt [No existe]** → «[No existe o sin acceso]».
- **Mensaje 12** «GET /orders/:id» → «GET /orders/:id (con la misma credencial)».

Aplicar los mismos cambios en el diagrama de comunicación de R04.

### R05 – Cambiar estado de pedido (diagrama de secuencia y de comunicación) — [Obligatorio]

- **Mensaje 2** «PATCH /orders/:id/status» → «PATCH /orders/:id/status (action, paymentMethod al confirmar)».
- **Mensaje 4** «Verifica el rol» → «Verifica el rol (o la titularidad si es una cancelación del comensal)».
- **Después del mensaje 7**, agregar un bloque `opt [confirm]` con el mensaje «Registra método de pago» de order.service hacia MongoDB.
- **Mensaje 13** «ORDER_UPDATED y order_status_changed» → «ORDER_UPDATED y order_status_changed (con reintentos)».

Aplicar los mismos cambios en el diagrama de comunicación de R05.

---

## 17. Estructura del software

### Árbol de carpetas — [Obligatorio]

Reemplazar estas líneas del árbol:

**Dice:**
```
│   │   ├── modules/
│   │   │   ├── auth/           # auth.middleware.ts (requireAuth, optionalAuth, requireRole)
│   │   │   ├── users/          # *.routes, *.controller, *.service, *.model, *.schemas
│   │   │   ├── categories/
│   │   │   ├── products/
│   │   │   ├── tables/
│   │   │   ├── orders/         # + order.state-machine.ts
│   │   │   ├── loyalty/        # coupon, couponTemplate, loyaltyConfig, pointsLedger
│   │   │   └── notifications/
│   │   └── shared/             # errors, middlewares, utils, validation, types
```

**Debe decir:**
```
│   │   ├── modules/
│   │   │   ├── auth/           # auth.middleware.ts (requireAuth, optionalAuth, requireRole)
│   │   │   ├── users/          # *.routes, *.controller, *.service, *.model, *.schemas
│   │   │   ├── categories/
│   │   │   ├── products/
│   │   │   ├── tables/
│   │   │   ├── orders/         # + order.state-machine.ts, order.events.ts, failedEvent.model.ts
│   │   │   ├── reviews/        # reseñas y calificación de pedidos (RF20)
│   │   │   ├── identity/       # consulta de DNI con proveedor intercambiable (RF12)
│   │   │   ├── loyalty/        # coupon, couponTemplate, loyaltyConfig, pointsLedger
│   │   │   ├── notifications/
│   │   │   └── maintenance/    # vencimiento de pedidos y reintento de eventos (RF19)
│   │   ├── shared/             # errors, middlewares (incl. rateLimit), utils, validation, types
│   │   └── test/               # utilidades para pruebas de integración
```

**Dice:**
```
│       ├── features/           # admin, auth, cart, catalog, checkout, orders, staff
│       ├── lib/                # cliente Axios, Supabase, React Query, formato
```

**Debe decir:**
```
│       ├── features/           # account, admin, auth, cart, catalog, checkout, identity, notifications, orders, staff
│       ├── lib/                # cliente Axios, Supabase, React Query, formato, credenciales de pedidos
```

**Dice:**
```
└── docs/
```

**Debe decir:**
```
├── docs/
└── .github/workflows/          # CI de backend y frontend, health check y mantenimiento programado
```

**Agregar después del árbol (opcional):**
> Las pruebas se ubican junto al código que verifican (archivos *.test.ts): Jest y Supertest en el backend, con una base MongoDB en memoria para las pruebas de integración, y Vitest en el frontend.

### 17.1 Patrones de diseño — tabla — [Obligatorio]

**Fila «Expiración perezosa (Lazy Expiration)», columna «Para qué» — Dice:**
> Marcar un cupón como EXPIRED al consultarlo, sin tareas programadas.

**Debe decir:**
> Marcar un cupón como EXPIRED al consultarlo. Los pedidos vencidos usan además una tarea programada (ver fila siguiente).

**Fila «Observer / Publish–Subscribe», columna «Dónde se aplica» — Dice:**
> config/realtime.ts y frontend useOrdersRealtime.ts

**Debe decir:**
> config/realtime.ts, orders/order.events.ts y frontend useOrdersRealtime.ts

**Agregar estas filas a la tabla:**

| Patrón | Tipo | Dónde se aplica | Para qué |
|---|---|---|---|
| Strategy (proveedor intercambiable) | Comportamiento | identity/dni.provider.ts (DniProvider, MockDniProvider) | Cambiar el proveedor de consulta de DNI (simulado o real) sin modificar el servicio ni la ruta. |
| Retry con espera exponencial | Comportamiento | shared/utils/retry.ts | Reintentar los avisos en tiempo real y las notificaciones antes de darlos por fallidos. |
| Bandeja de eventos fallidos (Outbox) | Datos | orders/failedEvent.model.ts y order.events.ts | Guardar los eventos que no se entregaron para reintentarlos después, sin duplicar notificaciones. |
| Tarea programada idempotente | Comportamiento | maintenance/maintenance.routes.ts y workflow Order Maintenance | Cancelar los pedidos PENDING vencidos una sola vez y reintegrar su stock exactamente una vez. |
| Credencial por objeto (capability token) | Seguridad | shared/utils/accessToken.ts y order.service.ts | Permitir que solo el invitado que creó el pedido lo consulte o cancele; se guarda únicamente el hash. |
| Rate limiter con almacenamiento compartido | Seguridad | shared/middlewares/rateLimit.ts | Limitar solicitudes por IP de forma consistente entre las instancias serverless. |

**Párrafo «Cadena de middlewares» — Dice:**
> Una ruta protegida encadena requireAuth (verifica el JWT y carga al usuario), requireRole (compara el rol con los permitidos) y validate (aplica el esquema Zod).

**Debe decir:**
> Una ruta protegida encadena el limitador de solicitudes, requireAuth (verifica el JWT y carga al usuario), requireRole (compara el rol con los permitidos) y validate (aplica el esquema Zod).

---

## 18. Diagramas de modelo de datos

### Introducción del punto 18 — [Obligatorio]

**Dice:**
> El modelo tiene 10 colecciones; el detalle de productos y el historial de estados viven dentro de cada pedido.

**Debe decir:**
> El modelo tiene 13 colecciones: 12 de la aplicación y una técnica (rate_limits) para el límite de solicitudes. El detalle de productos, el historial de estados y el método de pago viven dentro de cada pedido.

### 18.1 Diagrama conceptual — [Obligatorio]

**Agregar al diagrama** la entidad **Reseña**, relacionada con Pedido y Usuario.

**Agregar a la tabla de relaciones:**

| Relación | Cardinalidad | Regla de negocio |
|---|---|---|
| Pedido – Reseña | 1 : 0..1 | Solo un pedido entregado puede calificarse, una única vez. |
| Usuario – Reseña | 0..1 : N | La reseña de un invitado no tiene usuario, solo guestName. |
| Pedido – Evento fallido | 1 : N | Un aviso que no se pudo entregar queda pendiente de reintento. |

### 18.2 Diagrama lógico — [Obligatorio]

**Figura «modelo lógico – pedidos y catálogo»:**
- En **PEDIDO**, agregar los atributos: `string guestAccessTokenHash`, `date expiresAt`, `string payment.method`, `date payment.registeredAt`, `ObjectId payment.registeredBy FK`.
- Agregar la relación PEDIDO → USUARIO (payment.registeredBy).
- En **HISTORIAL_ESTADO**, agregar el atributo `string actorType`.
- Agregar la entidad **RESEÑA**: `ObjectId _id PK`, `ObjectId order FK UK`, `ObjectId customer FK`, `string guestName`, `number rating`, `string comment`. Relaciones: PEDIDO ||--o| RESEÑA y USUARIO |o--o{ RESEÑA.

**Figura «modelo lógico – fidelización y notificaciones»:**
- Agregar la entidad **EVENTO_FALLIDO**: `ObjectId _id PK`, `string type`, `ObjectId order FK`, `object payload`, `number attempts`, `string lastError`, `date resolvedAt`. Relación: PEDIDO ||--o{ EVENTO_FALLIDO.

### 18.3 Diagrama físico — tabla de colecciones — [Obligatorio]

**Fila `orders`, columna «Campos principales» — agregar al final:**
> guestAccessTokenHash (String, no se devuelve en las consultas), expiresAt (Date), payment (subdocumento: method String enum CASH/CARD/YAPE/PLIN, registeredAt Date, registeredBy ObjectId → users); cada entrada de statusHistory incluye actorType (String, enum ADMIN/STAFF/CUSTOMER/GUEST/SYSTEM)

**Fila `orders`, columna «Índices y restricciones» — Dice:**
> índices en customer y status; items con al menos 1 elemento; DINE_IN exige table; sin customer exige guestName

**Debe decir:**
> índices en customer y status, e índice compuesto status + expiresAt; items con al menos 1 elemento; DINE_IN exige table; sin customer exige guestName

**Agregar estas filas a la tabla:**

| Colección | Campos principales (tipo BSON) | Índices y restricciones |
|---|---|---|
| reviews | order (ObjectId → orders), customer (ObjectId → users o null), guestName (String), rating (Int32, 1 a 5), comment (String) | order único (una reseña por pedido) |
| failedevents | type (String, enum REALTIME_BROADCAST/NOTIFICATION), order (ObjectId → orders), payload (Object), attempts (Int32), lastError (String), resolvedAt (Date o null) | índice en resolvedAt |
| rate_limits | _id (String, clave del límite), hits (Int32), resetAt (Date) | índice TTL en resetAt; sin timestamps |

### 18.3 Ejemplo de documento de `orders` — [Obligatorio]

El ejemplo está en estado CONFIRMED, pero no tiene método de pago. Eso contradice el RF18, que exige registrarlo al confirmar. Reemplazar el bloque por:

```json
{
  "_id": ObjectId("..."),
  "customer": null,
  "guestName": "Laura",
  "guestPhone": "",
  "type": "DINE_IN",
  "table": ObjectId("..."),
  "items": [
    { "product": ObjectId("..."), "productName": "Café Americano", "unitPrice": 6.00, "quantity": 2, "subtotal": 12.00 },
    { "product": ObjectId("..."), "productName": "Limonada", "unitPrice": 7.00, "quantity": 2, "subtotal": 14.00 }
  ],
  "subtotal": 26.00,
  "discount": 0,
  "appliedCoupon": null,
  "total": 26.00,
  "pointsEarned": 0,
  "payment": { "method": "YAPE", "registeredAt": ISODate("..."), "registeredBy": ObjectId("...") },
  "status": "CONFIRMED",
  "statusHistory": [
    { "status": "PENDING", "date": ISODate("..."), "comment": "Pedido creado", "updatedBy": null, "actorType": "GUEST" },
    { "status": "CONFIRMED", "date": ISODate("..."), "comment": "", "updatedBy": ObjectId("..."), "actorType": "STAFF" }
  ],
  "notes": "",
  "expiresAt": ISODate("..."),
  "guestAccessTokenHash": "9f2c…",
  "createdAt": ISODate("..."),
  "updatedAt": ISODate("...")
}
```

**Agregar debajo del ejemplo:**
> El campo guestAccessTokenHash guarda solo el hash SHA-256 de la credencial del invitado. La API nunca lo incluye en sus respuestas.

---

## Lo que está correcto y no requiere cambios

Verificado contra el código:
- **14.1 Carta digital:** el texto coincide con la aplicación.
- **CUS01:** flujo y códigos 401 y 403 correctos.
- **CUS02:** orden por `order` y nombre correcto.
- **CUS07:** QR hacia `/carta?mesa=…`, respuesta 409 por número repetido y descarga `mesa-N.png`, todo correcto.
- **CUS09:** código de 10 caracteres y mensaje «El saldo de puntos no puede quedar negativo» correctos.
- **CUS10 y CUS11:** coinciden con la API.
- **Punto 17, tabla Router → Controller → Service → Model:** correcta.
- **Punto 18:** el resto de las filas de la tabla física (users, categories, products, tables, coupontemplates, coupons, pointsledgers, notifications y loyaltyconfigs) coincide con los modelos.
