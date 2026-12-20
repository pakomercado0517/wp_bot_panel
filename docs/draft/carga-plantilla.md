# Carga por plantilla CSV (horarios y servicios)

El alta del negocio no cambia. El operador crea la cuenta en `/alta`, conecta WhatsApp y el dueño entra por el login. El bot nace apagado. El dueño completa horarios, servicios y textos en el panel, y después enciende el bot.

Esta guía es para acelerar esa carga: el dueño puede llenar los formularios que ya existen, o subir **dos CSV**. El backend **no** lee el archivo. El panel parsea el CSV, muestra una vista previa y manda JSON.

Todas las rutas usan `Authorization: Bearer <accessToken>`. El `businessId` sale del token: no lo mandes en body ni en query.

Contrato canónico: `backend/docs/frontend/api-panel.md`.

## Aviso en el panel

Mientras `GET /api/business` traiga `isBotActive: false`, muestra un aviso: el dueño puede llenar horarios y servicios a mano, o subir la plantilla.

WhatsApp no ofrece esta carga. Con el bot apagado, el número puede estar conectado y los mensajes se guardan, pero el asistente no responde.

No enciendas el bot desde esta pantalla de carga. El dueño lo prende con `PATCH /api/business/bot` cuando ya revisó los datos:

```json
{ "isBotActive": true }
```

## Archivos que el panel debe aceptar

Solo estos dos CSV. Un archivo por carga. No mezcles servicios y horarios en el mismo CSV.

| Archivo | Para qué | Endpoint después de parsear |
| --- | --- | --- |
| `servicios.csv` | Catálogo | `POST /api/catalog/import` |
| `horarios.csv` | Horario semanal | `PATCH /api/business` con `hours` |

Reglas del archivo:

- Extensión `.csv`
- Codificación UTF-8
- Separador: coma `,`
- Primera fila: encabezados exactos, en minúsculas, en el orden de abajo
- Filas siguientes: un servicio o un día
- Sin filas vacías en medio
- Si un texto lleva coma, va entre comillas dobles: `"Corte, barba y ceja"`
- Excel, PDF y CSV con `;` se rechazan. Pide exportar a CSV UTF-8 con coma

Los textos del negocio (bienvenida, dirección, Maps, pagos, nota de confirmación) no van en estos archivos. Se editan en el formulario de negocio.

## `servicios.csv`

Encabezado obligatorio, exactamente así:

```csv
name,price,durationMinutes,description,currency,isAvailable,sortOrder
```

Ejemplo válido:

```csv
name,price,durationMinutes,description,currency,isAvailable,sortOrder
Corte clásico,250,30,Corte con lavado,MXN,true,1
Barba,150.5,20,,,
"Corte, barba y ceja",400,60,Combo,MXN,true,3
```

| Columna | Obligatoria | Valor válido | Si viene vacía |
| --- | --- | --- | --- |
| `name` | sí | Texto de 1 carácter o más | Error de fila |
| `price` | sí | Número mayor a 0. Punto decimal: `250` o `150.5` | Error de fila |
| `durationMinutes` | sí | Entero mayor a 0: `30` | Error de fila |
| `description` | no | Texto de 1 carácter o más | No se manda el campo |
| `currency` | no | Texto de 1 carácter o más, ej. `MXN` | No se manda; el backend usa `MXN` |
| `isAvailable` | no | Solo `true` o `false`, en minúsculas | No se manda; el backend usa `true` |
| `sortOrder` | no | Entero, puede ser `0` | No se manda; el backend usa `0` |

Errores de archivo, antes de preview:

- Falta el archivo o no es `.csv`
- El encabezado no coincide carácter por carácter, o el orden de columnas es otro
- Hay 0 filas de datos
- Hay más de 100 filas de datos

Errores de fila:

- `name` vacío
- `price` vacío, no numérico, `0` o negativo. Rechaza `"250.00"` con comillas, `$250`, `250,50` y `1,250`
- `durationMinutes` vacío, decimal (`30.5`) o menor o igual a 0
- `isAvailable` distinto de `true` o `false` (`sí`, `1`, `TRUE`)
- `sortOrder` no entero
- `description` o `currency` con solo espacios

`durationMinutes` es obligatorio. Una lista de precios sin duración no alcanza: el bot usa esos minutos para armar huecos.

## `horarios.csv`

Encabezado obligatorio, exactamente así:

```csv
weekday,opensAt,closesAt,breakStartsAt,breakEndsAt
```

Ejemplo válido:

```csv
weekday,opensAt,closesAt,breakStartsAt,breakEndsAt
1,10:00,19:00,14:00,16:00
2,10:00,19:00,,
3,10:00,14:00,,
```

| Columna | Obligatoria | Valor válido | Si viene vacía |
| --- | --- | --- | --- |
| `weekday` | sí | Entero `0` a `6`. `0` domingo, `1` lunes … `6` sábado | Error de fila |
| `opensAt` | sí | `"HH:mm"` 24 h, ej. `09:00`, `10:00` | Error de fila |
| `closesAt` | sí | `"HH:mm"` 24 h, posterior a `opensAt` | Error de fila |
| `breakStartsAt` | no | `"HH:mm"` | Sin comida, si `breakEndsAt` también está vacía |
| `breakEndsAt` | no | `"HH:mm"` | Sin comida, si `breakStartsAt` también está vacía |

Un día cerrado **no lleva fila**. No pongas `closed` ni dejes `opensAt` vacío.

Errores de archivo:

- Encabezado distinto o en otro orden
- 0 filas de datos
- Más de 7 filas
- El mismo `weekday` repetido

Errores de fila:

- `weekday` fuera de `0`–`6`, o escrito como `lunes`
- Hora que no sea `HH:mm` (`9:00`, `10:00:00`, `10.00`, `7pm`)
- `closesAt` menor o igual a `opensAt`
- Solo una de las dos horas de comida
- Comida fuera de la apertura: debe cumplirse `opensAt < breakStartsAt < breakEndsAt < closesAt`

`09:00` es válido. `9:00` no.

## Qué hace el panel antes de enviar

1. Acepta solo `.csv` con el encabezado de esa plantilla.
2. Parsea con coma y UTF-8. Recorta espacios al inicio y al final de cada celda.
3. Valida archivo y cada fila con las reglas de arriba.
4. Muestra preview y errores por fila (`fila 3: durationMinutes inválido`). No envíes un lote a medias.
5. Si un `name` ya existe en el catálogo, avisa. El backend **sí** permite duplicados: no deduplica.
6. Convierte las filas válidas a JSON y llama al API.

Mapeo de `servicios.csv` a JSON:

- `price` y `durationMinutes` y `sortOrder` pasan a number
- `isAvailable` pasa a boolean
- Celda opcional vacía: omite la clave, no mandes `""`

Mapeo de `horarios.csv` a JSON:

- `weekday` pasa a number
- Si no hay comida, omite `breakStartsAt` y `breakEndsAt`, o mándalas `null`
- El body de `hours` es el set completo de días abiertos de ese CSV

## Servicios: `POST /api/catalog/import`

Agrega los servicios al catálogo actual. No borra ni reemplaza los que ya estaban.

```http
POST /api/catalog/import
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{
  "items": [
    {
      "name": "Corte clásico",
      "description": "Corte con lavado",
      "price": 250,
      "currency": "MXN",
      "durationMinutes": 30,
      "isAvailable": true,
      "sortOrder": 1
    },
    {
      "name": "Barba",
      "price": 150.5,
      "durationMinutes": 20
    }
  ]
}
```

- `items`: de 1 a 100 servicios
- Cada ítem usa las mismas reglas que `POST /api/catalog`
- `currency`, `description`, `isAvailable` y `sortOrder` se pueden omitir. Si omites `currency`, el backend usa `MXN`
- Si una fila es inválida, responde **400** `VALIDATION_ERROR` y no crea ningún servicio de ese lote
- Éxito: **201** con el arreglo de ítems creados

```json
[
  {
    "id": "clx...",
    "name": "Corte clásico",
    "description": "Corte con lavado",
    "price": "250.00",
    "currency": "MXN",
    "durationMinutes": 30,
    "isAvailable": true,
    "sortOrder": 1,
    "createdAt": "2026-03-27T00:00:00.000Z",
    "updatedAt": "2026-03-27T00:00:00.000Z"
  }
]
```

Al leer, `price` llega como string (`"250.00"`). Al escribir, mándalo como number.

Si el dueño sube la plantilla otra vez, los servicios se **agregan**. No sustituyen el catálogo. El alta de a uno (`POST /api/catalog`) sigue igual.

Límite del panel: 100 peticiones por IP cada 15 minutos en `/api`. Un lote cuenta como una sola petición.

## Horarios y textos: `PATCH /api/business`

No hay ruta nueva. El mismo `PATCH` de siempre.

Si mandas `hours`, **reemplaza** el horario completo del negocio:

```json
{
  "hours": [
    {
      "weekday": 1,
      "opensAt": "10:00",
      "closesAt": "19:00",
      "breakStartsAt": "14:00",
      "breakEndsAt": "16:00"
    },
    { "weekday": 2, "opensAt": "10:00", "closesAt": "19:00" }
  ]
}
```

Puedes mandar en el mismo body los textos que vengan del formulario:

```json
{
  "welcomeMessage": "¡Hola! Bienvenido.",
  "address": "Av. Insurgentes Sur 1234",
  "mapsUrl": "https://maps.google.com/?q=...",
  "paymentMethods": "Efectivo y transferencia",
  "bookingConfirmationNote": "Llega 10 min antes."
}
```

`welcomeMessage` tiene entre 1 y 240 caracteres. `bookingConfirmationNote` puede ir vacío y admite hasta 160. Para limpiar `address` o `mapsUrl`, envía `null` o `""`.

La respuesta es el mismo shape que `GET /api/business`.

## Errores

El cuerpo es `{ "error": { "code", "message" } }`. En validación también viene `error.details`.

| Status | Código | Qué hacer |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | Sesión vencida. El cliente HTTP ya limpia y manda a login |
| 400 | `VALIDATION_ERROR` | Muestra los campos o filas inválidas. No reintentes el mismo lote |
| 429 | `RATE_LIMITED` | Espera y vuelve a intentar |

Ramifica por `error.code`, no solo por el status.

Los errores de CSV (encabezado, fila, formato) se resuelven en el panel. El backend solo ve el JSON ya armado.

## Qué no hacer

- No subas el archivo al backend. Solo JSON.
- No aceptes Excel, PDF ni CSV con punto y coma.
- No cambies los nombres ni el orden de las columnas.
- No mandes `businessId`.
- No reemplaces el catálogo desde esta carga: el import solo agrega.
- No enciendas el bot en automático al terminar el import. El dueño revisa y lo activa.
- No ofrezcas esta carga por WhatsApp.
