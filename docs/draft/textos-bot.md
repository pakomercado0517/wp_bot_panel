# Textos del bot

El negocio edita el saludo y una nota corta al confirmar la cita. El bot arma el menú, la lista del catálogo y los datos de la reserva. El panel no manda mensajes a WhatsApp.

Contrato HTTP: `GET` y `PATCH /api/business`, sección 7.4 de `backend/docs/frontend/api-panel.md`.

Todas las rutas usan `Authorization: Bearer <accessToken>`. No envíes `businessId`.

## Saludo

`welcomeMessage` es solo la primera línea del menú. El bot, debajo, avisa que por ahora solo entiende números y pinta las opciones 1 a 5. No hace falta repetir esas instrucciones en el saludo.

Al guardar: texto recortado, entre 1 y 240 caracteres. Vacío responde `400` `VALIDATION_ERROR`.

Los negocios nuevos reciben `¡Hola! Bienvenido.` Si un saludo viejo ya dice «escribe el número», conviene acortarlo: si no, el cliente ve la instrucción dos veces.

## Nota al confirmar

Campo nuevo: `bookingConfirmationNote`.

En `GET /api/business` llega siempre, como `""` si el negocio no escribió nada.

```json
{
  "welcomeMessage": "¡Hola! Bienvenido.",
  "bookingConfirmationNote": "Llega 10 min antes."
}
```

`PATCH /api/business` lo acepta solo o junto con otros campos. Máximo 160 caracteres. `""` borra la nota.

```json
{ "bookingConfirmationNote": "Llega 10 min antes." }
```

```json
{ "bookingConfirmationNote": "" }
```

WhatsApp no sustituye la nota por los datos de la cita. El bot escribe servicio, con quién y cuándo, y después la nota si no está vacía. Cierra con cómo volver al menú. La nota no sale al cancelar ni al confirmar un recordatorio.

## Dirección y pagos

`address` es la línea que ve el cliente en horario y ubicación. Una calle corta, no el domicilio completo.

`paymentMethods` sigue siendo el texto del negocio. En WhatsApp cabe en una sola línea: si pasa de 80 caracteres, el bot lo corta.

## Catálogo

No hay campo nuevo. `description` es el detalle, no la lista.

En el chat la lista muestra el emoji del número, el nombre, la duración y el precio (`$250`, sin moneda y sin `.00`). Del 10 en adelante el número va en texto (`10.`). Al elegir el número, el bot muestra la descripción completa. Si viene vacía o `null`, dice que no hay más detalle. Desde esa ficha, `1` reserva ese servicio (el siguiente paso ya lo trae elegido) y `2` vuelve a la lista.

En el formulario del catálogo, la caja de descripción debe decir que se ve al elegir el número y que no sale en la lista.

## Paso nuevo en los chats

`flowStep` puede ser `CATALOG_DETAIL`: el cliente está viendo la ficha de un servicio.

En la bandeja, la etiqueta es «Detalle del servicio».

## Qué cambiar en el panel

- `BusinessSettings` y `UpdateBusinessBody` en [src/api/types.ts](../../src/api/types.ts): `bookingConfirmationNote` (`string` al leer; opcional al escribir, `""` para borrar).
- El mismo campo en el esquema y en el formulario de [src/features/business/business-page.tsx](../../src/features/business/business-page.tsx). Textarea «Nota al confirmar la cita», tope 160. Ayuda: texto breve después de los datos de la cita; vacío si no quieren agregar nada.
- Saludo: tope 240. Ayuda: solo el saludo; el bot añade las opciones y avisa que, por ahora, solo entiende números.
- Dirección: ayuda de que es la línea que ve WhatsApp.
- [src/features/catalog/catalog-page.tsx](../../src/features/catalog/catalog-page.tsx): la ayuda de la descripción, sin cambiar el contrato del catálogo.
- `FlowStep` y el mapa de etiquetas en [src/features/conversations/conversation-ui.ts](../../src/features/conversations/conversation-ui.ts): `CATALOG_DETAIL`.

El panel no edita las opciones 1 a 5 ni el aviso de que el bot solo lee números. Esos textos son del sistema.
