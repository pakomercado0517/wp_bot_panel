# Pagos y vigencia de la cuenta

Cada negocio paga por usar el bot. Al dueño se le muestra la cuenta para transferir por SPEI. El operador registra el pago a mano en su consola: transferencia, efectivo o tarjeta de débito o crédito cobrada por fuera. El panel no procesa cobros: no hay pasarela, no se capturan datos de tarjeta ni se suben comprobantes.

## Estado del backend

| Parte | Estado |
| --- | --- |
| Regla de vigencia: el bot y los recordatorios se detienen si no hay pago | Hecha, sin desplegar |
| Endpoints para consultar la vigencia y registrar pagos | Hechos, sin desplegar |
| Correos de aviso de vencimiento y suspensión | Pendiente (no requiere frontend) |

Los contratos de este documento ya responden en el backend local. Antes hay que correr `pnpm prisma:migrate` en `backend/`.

## Reglas de negocio

- El bot contesta solo si `isBotActive` está encendido **y** la cuenta está al corriente. Son dos cosas distintas.
- Un negocio nuevo no tiene prueba gratis: el bot no contesta hasta que se registre su primer pago.
- Después del vencimiento hay 5 días de gracia.
- Los negocios que ya existían quedan exentos.
- Suspendido, el dueño sigue entrando al panel: ve conversaciones, agenda, catálogo y configuración. No bloquees ninguna pantalla.
- El dueño consulta su vigencia, pero no puede cambiarla.

## Estados

El backend calcula `status`. El panel no lo deduce de las fechas.

| `status` | Significado | El bot contesta (si está encendido) |
| --- | --- | --- |
| `EXEMPT` | No se le cobra | Sí |
| `ACTIVE` | Pagado y vigente | Sí |
| `GRACE` | Vencido, dentro de los 5 días | Sí |
| `SUSPENDED` | Sin pago, o gracia agotada | No |

`SUSPENDED` con `paidUntil: null` es una cuenta que nunca ha pagado. Usa textos de activación, no de vencimiento.

## Vista del dueño

`GET /api/business/billing` con `Authorization: Bearer <accessToken>`. No envíes `businessId`.

```json
{
  "status": "ACTIVE",
  "paidUntil": "2027-01-29T05:59:59.999Z",
  "graceEndsAt": "2027-02-03T05:59:59.999Z",
  "transfer": {
    "beneficiary": "Nombre del titular",
    "bank": "Nombre del banco",
    "clabe": "000000000000000000"
  }
}
```

- `paidUntil` y `graceEndsAt` son `string | null`, en UTC. Muestra la fecha en la zona de `GET /api/business` → `timezone`, no en la del navegador.
- `transfer` es `null` si el backend no tiene los datos bancarios. En ese caso, no muestres el bloque de la CLABE.
- Esta ruta cuenta para el límite de 100 peticiones cada 15 minutos. No hagas polling frecuente; basta con consultar al cargar y con el botón «Actualizar».

### Aviso en el panel

Un banner en [src/components/app-shell.tsx](../../src/components/app-shell.tsx), junto a `InstallationBanner`.

| Caso | Texto sugerido |
| --- | --- |
| `EXEMPT` | Sin aviso |
| `ACTIVE`, faltan más de 5 días | Sin aviso |
| `ACTIVE`, faltan 5 días o menos | «Tu plan vence el {fecha}. Haz tu transferencia para no detener el bot.» |
| `GRACE` | «Tu plan venció el {fecha}. El bot se detendrá el {fin de gracia}.» |
| `SUSPENDED` con `paidUntil` | «Tu bot está suspendido por falta de pago. Tus clientes no reciben respuesta.» |
| `SUSPENDED` sin `paidUntil` | «Activa tu cuenta: el bot empezará a contestar cuando registremos tu primer pago.» |

Si coinciden este aviso y el de instalación pendiente, muestra primero el de instalación y debajo el de pago.

### Sección «Mi plan»

En [src/features/business/business-page.tsx](../../src/features/business/business-page.tsx):

- Estado y fecha de vencimiento.
- Titular, banco y CLABE, con botón para copiar la CLABE.
- Indicación de concepto: el nombre del negocio.
- Nota: «El pago se refleja cuando lo confirmamos».

### Estado del bot

Con `status: "SUSPENDED"`, `isBotActive` puede seguir en `true`. No muestres «Activo» en ese caso.

- [business-page.tsx](../../src/features/business/business-page.tsx): muestra «Suspendido por pago» en lugar de «Activo».
- [conversations-page.tsx](../../src/features/conversations/conversations-page.tsx): junto al control del bot, explica que no contesta por falta de pago. Encenderlo no lo reactiva.

## Consola del operador

Todas las rutas usan `X-Operator-Key` y `auth: false`, como las de [src/api/operator.ts](../../src/api/operator.ts).

### Lista de negocios

`GET /api/operator/businesses` agrega dos campos a cada negocio:

```json
{ "billingStatus": "GRACE", "paidUntil": "2027-01-29T05:59:59.999Z" }
```

En [businesses-page.tsx](../../src/features/operator/businesses-page.tsx), una etiqueta de pago junto a «Bot encendido / apagado».

### Detalle del negocio

En [business-detail-page.tsx](../../src/features/operator/business-detail-page.tsx), una sección «Pagos» con estado, formulario de registro, historial y ajuste de vigencia.

`GET /api/operator/businesses/:businessId/billing`

```json
{
  "status": "ACTIVE",
  "billingExempt": false,
  "paidUntil": "2027-01-29T05:59:59.999Z",
  "graceEndsAt": "2027-02-03T05:59:59.999Z"
}
```

`GET /api/operator/businesses/:businessId/payments` devuelve los pagos, del más reciente al más antiguo:

```json
[
  {
    "id": "clx...",
    "amount": "500.00",
    "currency": "MXN",
    "method": "SPEI",
    "reference": "CLAVE-DE-RASTREO",
    "paidOn": "2026-12-28",
    "months": 1,
    "periodStart": "2026-12-29T05:59:59.999Z",
    "periodEnd": "2027-01-29T05:59:59.999Z",
    "voidedAt": null,
    "createdAt": "2026-12-28T21:50:00.000Z"
  }
]
```

### Registrar un pago

`POST /api/operator/businesses/:businessId/payments`

```json
{
  "amount": 500,
  "method": "SPEI",
  "reference": "CLAVE-DE-RASTREO",
  "paidOn": "2026-12-28",
  "months": 1
}
```

| Campo | Regla |
| --- | --- |
| `amount` | Número positivo con máximo 2 decimales. En la respuesta llega como string |
| `method` | `"SPEI"`, `"CASH"`, `"DEBIT_CARD"` o `"CREDIT_CARD"` |
| `reference` | Obligatoria con `SPEI`, donde no se puede repetir. Opcional en los demás (folio o autorización). Máximo 60; se guarda en mayúsculas |
| `paidOn` | `YYYY-MM-DD`, no futura |
| `months` | Entero de 1 a 12 |

Responde `201` con `{ "payment": {...}, "billing": {...} }`.

El backend calcula el periodo: empieza en la fecha posterior entre hoy y `paidUntil`, así que pagar antes no quita días. No lo calcules en el panel.

Antes de enviar, pide confirmación con el negocio, el monto y los meses. Deshabilita el botón mientras se guarda.

### Anular un pago

No hay borrado. Solo se puede anular el pago que define la vigencia actual, normalmente el más reciente. `POST /api/operator/businesses/:businessId/payments/:paymentId/void`, sin body, responde `200` con `{ "payment": {...}, "billing": {...} }`.

Pide confirmación: anular puede suspender el negocio.

Etiquetas de método: Transferencia SPEI, Efectivo, Tarjeta de débito y Tarjeta de crédito. En el historial, los anulados se muestran marcados.

### Ajustar la vigencia

`PATCH /api/operator/businesses/:businessId/subscription`, para cortesías y correcciones. Envía al menos un campo:

```json
{ "billingExempt": false, "paidUntilDate": "2027-01-31" }
```

`paidUntilDate` es `YYYY-MM-DD` (el backend la toma como el final de ese día en la zona del negocio) o `null`. Responde `200` con el mismo shape que `GET .../billing`.

## Errores

| Status | `error.code` | Qué hacer |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Marcar los campos con `getValidationFieldErrors` |
| 401 | `OPERATOR_UNAUTHORIZED` | Volver a pedir la clave de operador |
| 404 | `BUSINESS_NOT_FOUND` | Regresar a la lista |
| 404 | `PAYMENT_NOT_FOUND` | Recargar el historial |
| 409 | `PAYMENT_REFERENCE_TAKEN` | «Esa referencia ya está registrada» |
| 409 | `PAYMENT_ALREADY_VOIDED` | Recargar el historial |
| 409 | `PAYMENT_NOT_VOIDABLE` | «Anula primero el pago más reciente o ajusta la vigencia» |

## Cambios en el código

- `src/api/types.ts`: `BillingStatus`, `PaymentMethod`, `Payment`, `OwnerBilling`, `OperatorBilling` y los bodies.
- `src/api/billing.ts`: la consulta del dueño.
- `src/api/operator.ts`: las rutas de operador y los campos nuevos de `OperatorBusinessListItem`.
- `src/api/query-keys.ts`: `business.billing()`, `operator.billing(businessId)` y `operator.payments(businessId)`.
- Después de registrar, anular o ajustar, invalidar `operator.billing`, `operator.payments` y `operator.businesses`.

## Lista de revisión

- [ ] Cada `status` muestra el aviso correcto, incluida la cuenta que nunca ha pagado.
- [ ] Una cuenta exenta no ve avisos ni CLABE.
- [ ] Un negocio suspendido no aparece como «Activo».
- [ ] Las fechas salen en la zona del negocio.
- [ ] Doble clic en «Registrar pago» no envía dos veces.
- [ ] La referencia repetida muestra su mensaje.
- [ ] El dueño no tiene ningún control que cambie su vigencia.
- [ ] Se ve bien en móvil.
