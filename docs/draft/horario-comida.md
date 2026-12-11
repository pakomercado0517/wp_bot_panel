# Hora de comida

El negocio puede marcar un receso por día. Ese tramo no se ofrece en WhatsApp, para ninguna persona del local. El panel solo lo configura: no agenda citas.

Contrato HTTP: `GET` y `PATCH /api/business`, sección 7.4 de `backend/docs/frontend/api-panel.md`. El detalle de abajo es el cambio respecto al horario de una sola apertura y cierre.

Todas las rutas usan `Authorization: Bearer <accessToken>`. No envíes `businessId`.

## Respuesta

Cada item de `hours` puede traer comida:

```json
{
  "id": "clx...",
  "weekday": 1,
  "opensAt": "10:00",
  "closesAt": "19:00",
  "breakStartsAt": "14:00",
  "breakEndsAt": "16:00"
}
```

Sin comida, `breakStartsAt` y `breakEndsAt` llegan en `null`. Un día cerrado sigue sin fila. `weekday`: `0` = domingo … `6` = sábado. Las horas son `"HH:mm"` en 24 h.

## Guardar

`PATCH /api/business` con `hours` reemplaza el horario completo. Un `weekday` por fila. Manda el par junto, o no lo mandes (también vale `null` en las dos):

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

El día 2 queda sin comida. Si el formulario solo reenvía `opensAt` y `closesAt`, un receso ya guardado se borra.

Validación (`400`, código `VALIDATION_ERROR`):

- Las dos horas juntas, o ninguna.
- `opensAt < breakStartsAt < breakEndsAt < closesAt`.

## Qué cambiar en el panel

Hoy [src/api/types.ts](../../src/api/types.ts) y el formulario de [src/features/business/business-page.tsx](../../src/features/business/business-page.tsx) solo conocen `opensAt` y `closesAt`.

- En `BusinessHourItem` y `BusinessHourInput`, agregar `breakStartsAt` y `breakEndsAt` (`string | null` al leer; al escribir, el par o nada).
- Por cada día habilitado, comida opcional. Si el día está apagado, no se envía la fila.
- Al cargar `GET /api/business`, rellenar el par cuando no venga en `null`.
- Al guardar, incluirlo solo si el día lo tiene. No hace falta repetir la misma comida en todos los días.

## Efecto en el chat

El corte es del negocio, no de una persona. Con comida `14:00`–`16:00`, el bot ofrece huecos hasta las `14:00` y otra vez desde las `16:00`. Un servicio que empezaría antes y terminaría dentro de la comida tampoco sale. Las citas que ya existan en ese horario siguen en la agenda.
