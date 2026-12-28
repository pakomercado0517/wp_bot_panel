# URLs de pagos

Base: `VITE_API_URL`. En local, `http://localhost:3001`.

El detalle de estados, textos y pantallas está en [pagos.md](./pagos.md).

## Dueño

Header: `Authorization: Bearer <accessToken>`. No se envía `businessId`.

| Método | URL | Para qué | Conectada en el panel |
| --- | --- | --- | --- |
| `GET` | `/api/business/billing` | Estado, vencimiento y datos de transferencia | **No** |

```json
{
  "status": "ACTIVE",
  "paidUntil": "2027-01-29T05:59:59.999Z",
  "graceEndsAt": "2027-02-03T05:59:59.999Z",
  "transfer": {
    "beneficiary": "Titular de prueba",
    "bank": "Banco de prueba",
    "clabe": "012345678901234567"
  }
}
```

`status`: `EXEMPT`, `ACTIVE`, `GRACE` o `SUSPENDED`. `paidUntil`, `graceEndsAt` y `transfer` pueden ser `null`.

## Operador

Header: `X-Operator-Key`. Sin token (`auth: false`).

| Método | URL | Para qué | Función en `src/api/operator.ts` |
| --- | --- | --- | --- |
| `GET` | `/api/operator/businesses` | Lista, con `billingStatus` y `paidUntil` | `listOperatorBusinesses` |
| `GET` | `/api/operator/businesses/:businessId/billing` | Vigencia del negocio | `getOperatorBilling` |
| `GET` | `/api/operator/businesses/:businessId/payments` | Historial | `listOperatorPayments` |
| `POST` | `/api/operator/businesses/:businessId/payments` | Registrar un pago (`201`) | `createOperatorPayment` |
| `POST` | `/api/operator/businesses/:businessId/payments/:paymentId/void` | Anular un pago, sin body | `voidOperatorPayment` |
| `PATCH` | `/api/operator/businesses/:businessId/subscription` | Cortesía o corrección de vigencia | `updateOperatorSubscription` |

### Bodies

Registrar un pago:

```json
{
  "amount": 500,
  "method": "SPEI",
  "reference": "CLAVE-DE-RASTREO",
  "paidOn": "2026-12-28",
  "months": 1
}
```

`method`: `SPEI`, `CASH`, `DEBIT_CARD` o `CREDIT_CARD`. `reference` es obligatoria solo con `SPEI`.

Ajustar la vigencia (al menos un campo):

```json
{ "billingExempt": false, "paidUntilDate": "2027-01-31" }
```

## Falta en el panel

La consola del operador ya usa sus rutas. La vista del dueño todavía no consulta `GET /api/business/billing`:

- Función en `src/api/billing.ts` y query key `business.billing()`.
- Banner de vencimiento en `app-shell.tsx`.
- Sección «Mi plan» en la pantalla de negocio.
- «Suspendido por pago» en lugar de «Activo» en negocio y conversaciones.
