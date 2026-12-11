# Días festivos

El panel puede cerrar una fecha y volver a abrirla, sin cambiar el horario semanal. Ese día deja de ofrecerse en WhatsApp para todo el personal. Las citas que ya existan siguen en el libro y no se avisa por WhatsApp.

Contrato HTTP: sección 7.11 de `backend/docs/frontend/api-panel.md`.

Todas las rutas usan `Authorization: Bearer <accessToken>`. No envíes `businessId`. La fecha es `YYYY-MM-DD` en la zona de `GET /api/business` → `timezone`.

## Endpoints

`GET /api/closures` responde 200 con los cierres de hoy en adelante, ordenados por fecha:

```json
[
  { "id": "clx...", "date": "2026-12-25", "label": "Navidad" }
]
```

`label` es `string | null`.

Crear:

```http
POST /api/closures
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{ "date": "2026-12-25", "label": "Navidad" }
```

`label` es opcional, se recorta y como máximo tiene 80 caracteres. Vacío o ausente se guarda como `null`. La respuesta es 201 con `{ id, date, label }`.

Errores:

- Fecha pasada, formato distinto de `YYYY-MM-DD` o `label` demasiado largo: `400` `VALIDATION_ERROR`.
- Esa fecha ya está cerrada: `409` `CLOSURE_DATE_TAKEN`.

Reabrir:

```http
DELETE /api/closures/:id
Authorization: Bearer <accessToken>
```

Responde `204` sin cuerpo. Un id de otro negocio o inexistente: `404` `CLOSURE_NOT_FOUND`.

## Qué cambiar en el panel

Hoy [src/api/types.ts](../../src/api/types.ts) no conoce estos cierres.

- Agregar el tipo `{ id: string; date: string; label: string | null }` y el body `{ date: string; label?: string }`.
- En la pantalla de negocio, junto al horario semanal, una lista de fechas cerradas: ver las próximas, agregar una (fecha y nota opcional) y quitarla para reabrir el día.
- No mandes el festivo dentro de `hours`. El horario de la semana se queda igual.
- Al armar la fecha, usa la zona del negocio, no la del navegador.

## Efecto en el chat

Con el 25 de diciembre cerrado, ese día no sale para agendar ni para reagendar. Si el cliente ya tenía un horario de ese día en el chat y confirma después del cierre, la cita no se guarda y el bot vuelve a ofrecer huecos libres. El menú de horario puede mostrar `Cerrado: 25/12 Navidad`.
