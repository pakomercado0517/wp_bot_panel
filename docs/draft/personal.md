# Personal y agenda del día

El panel da de alta a quien atiende y muestra las citas de un día. El cliente agenda por WhatsApp. El panel no crea ni cancela citas.

Todas las rutas usan `Authorization: Bearer <accessToken>`. El `businessId` sale del token.

## Personal

`GET /api/staff` devuelve un arreglo ordenado por `sortOrder` y luego por nombre.

```ts
const staff = await fetch(`${apiBase}/api/staff`, {
  headers: { Authorization: `Bearer ${accessToken}` },
}).then((response) => response.json());
```

Crear:

```http
POST /api/staff
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{ "name": "Luis", "isActive": true, "sortOrder": 1 }
```

`name` es obligatorio. `isActive` y `sortOrder` se pueden omitir. La respuesta es 201 con la persona:

```json
{
  "id": "clx...",
  "name": "Luis",
  "isActive": true,
  "sortOrder": 1,
  "createdAt": "2026-04-07T16:00:00.000Z",
  "updatedAt": "2026-04-07T16:00:00.000Z"
}
```

Editar manda solo los campos que cambian. `PATCH /api/staff/:id` responde 200 con la persona. Para que deje de salir en el bot sin borrar sus citas, envía `{ "isActive": false }`.

`DELETE /api/staff/:id` responde 204. Si tiene citas, responde 409 `STAFF_IN_USE`. Una persona de otro negocio responde 404 `STAFF_NOT_FOUND`.

Al registrar el negocio, el backend crea una persona activa con el nombre del dueño. Con una sola persona activa, el bot salta la pregunta y agenda con ella. Desde la segunda persona activa, el bot pregunta con quién y agrega la opción "Quien esté disponible".

## Agenda del día

```http
GET /api/appointments?date=2026-04-07
Authorization: Bearer <accessToken>
```

`date` es `YYYY-MM-DD` en la zona horaria del negocio. La respuesta trae las citas de ese día, ya ordenadas por hora:

```json
{
  "date": "2026-04-07",
  "appointments": [
    {
      "id": "clx...",
      "startsAt": "2026-04-07T16:00:00.000Z",
      "endsAt": "2026-04-07T16:30:00.000Z",
      "status": "CONFIRMED",
      "staff": { "id": "clx...", "name": "Luis" },
      "service": { "id": "clx...", "name": "Corte clásico" },
      "customer": {
        "id": "clx...",
        "name": "Ana",
        "phoneNumber": "5215512345678"
      }
    }
  ]
}
```

Agrupa `appointments` por `staff.id` para mostrar una columna por persona. `startsAt` y `endsAt` vienen en UTC. `status` es `PENDING`, `CONFIRMED` o `CANCELLED`.

Dos personas pueden tener cita a la misma hora. La misma persona no.

Una fecha mal formada responde 400 `VALIDATION_ERROR`.
