# Margen de limpieza

El negocio puede dejar unos minutos entre una cita y la siguiente. El mismo número aplica a todos los servicios. El panel solo lo configura: no agenda citas.

Contrato HTTP: `GET` y `PATCH /api/business`, sección 7.4 de `backend/docs/frontend/api-panel.md`.

Todas las rutas usan `Authorization: Bearer <accessToken>`. No envíes `businessId`.

## Respuesta

El número va en la raíz del negocio, junto a los datos que ya se editan con el horario:

```json
{
  "handoffTimeoutMinutes": 45,
  "cleanupMinutes": 10,
  "hours": []
}
```

`cleanupMinutes` es un entero de 0 a 120. `0` es el default y no agrega tiempo.

## Guardar

`PATCH /api/business` acepta el campo solo:

```json
{ "cleanupMinutes": 10 }
```

`0` vuelve al comportamiento de hoy. Un número negativo o mayor a 120 responde `400` con código `VALIDATION_ERROR`.

## Qué cambiar en el panel

Hoy [src/api/types.ts](../../src/api/types.ts) no declara `cleanupMinutes`. El formulario de horario está en [src/features/business/business-page.tsx](../../src/features/business/business-page.tsx).

- Agregar `cleanupMinutes: number` al tipo de negocio.
- Mostrar el campo junto al horario, en minutos.
- Al cargar `GET /api/business`, rellenar el número.
- Al guardar, enviarlo en el `PATCH`. `0` es válido.

## Efecto en el chat

El menú sigue mostrando la duración del servicio, por ejemplo `30 min`. No suma el margen ahí.

La cita guardada sí ocupa el servicio más el margen. Con 10 minutos, un servicio que acaba a las 10:30 deja el fin en las 10:40, y el bot no ofrece las 10:30. Con `0`, ese hueco sí sale.
