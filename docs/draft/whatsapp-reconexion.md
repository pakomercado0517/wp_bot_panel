# WhatsApp desconectado en el panel

El dueño vuelve a vincular el número cuando se cierra la sesión de WhatsApp Web. El panel no llama a Evolution: pide estas rutas y pinta el estado y el QR.

El alta del operador sigue en [qr-evolution.md](./qr-evolution.md). Estas rutas usan el Bearer del dueño. El `businessId` sale del token. No lo envíes en el body ni en el query.

El aviso de esta pantalla habla de la sesión de WhatsApp. Apagar el bot sigue siendo `PATCH /api/business/bot`. Con la sesión caída, la agenda y el resto del panel siguen. Un mensaje que no alcanzó a salir no se reenvía al reconectar.

## Estado

`GET /api/business/whatsapp`

```http
GET /api/business/whatsapp
Authorization: Bearer <accessToken>
```

```ts
const status = await api<WhatsappConnection>('/api/business/whatsapp')
```

Consulta esto cada 60 segundos mientras el panel está abierto. Esta ruta no genera un QR: `qr` llega siempre `null`.

```json
{
  "evolutionInstanceName": "barberia-centro-ab12",
  "state": "close",
  "qr": null
}
```

`state` es `open`, `connecting` o `close`.

- `open`: el número está vinculado. No muestres aviso.
- `close` o `connecting`: muestra un aviso de que WhatsApp está desconectado y el bot no puede contestar, con un botón «Volver a vincular».

`evolutionInstanceName` no se muestra.

## Volver a vincular

`POST /api/business/whatsapp/connection`

Sin body. Ábrelo solo cuando el dueño entra al diálogo. Vuelve a llamar cada 10 segundos hasta que `state` sea `open`. Entonces quita el QR y muestra que el número quedó conectado.

```json
{
  "evolutionInstanceName": "barberia-centro-ab12",
  "state": "connecting",
  "qr": "data:image/png;base64,..."
}
```

`qr` ya es una URL de imagen.

```tsx
{qr ? <img src={qr} alt="Código QR de WhatsApp" /> : null}
```

Si `state` no es `open` y `qr` es `null`, sigue consultando. Evolution a veces tarda en armar el código.

Quien escanea es el mismo número del negocio, en WhatsApp → Dispositivos vinculados. El texto del diálogo lo dice.

Hay un límite de 120 llamadas cada 15 minutos solo para este `POST`. El `GET` entra en el límite general del panel, por eso va cada 60 segundos y no cada 10.

## Errores

| Status | Código | Qué hacer |
| --- | --- | --- |
| 401 | `UNAUTHORIZED` | El cliente `api()` ya limpia la sesión y manda al login. |
| 502 | `EVOLUTION_CONNECT_FAILED` | Evolution no respondió. Se puede reintentar. |
| 503 | `API_PUBLIC_URL_REQUIRED` | Falta la URL pública del API. Es un fallo del servidor, no del dueño. |
| 429 | `RATE_LIMITED` | Demasiadas consultas. Espera y vuelve a pedir. |

`GET` no crea la instancia ni pide un QR. El `POST` crea la instancia si todavía no existe, deja el webhook y, si el número no está conectado, devuelve el código para escanear.
