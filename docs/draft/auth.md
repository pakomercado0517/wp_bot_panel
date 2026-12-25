# Autenticación del panel (frontend)

Guía para integrar login/registro y rutas protegidas contra el backend de TresAssist.

**Estado actual:** solo access token JWT (15 minutos). **No hay** refresh token, logout en servidor ni cookies de sesión.

---

## 1. Endpoints

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| `POST` | `/api/auth/register` | No | Crea negocio + usuario `OWNER` |
| `POST` | `/api/auth/login` | No | Devuelve access token + usuario |
| `GET` | `/api/users/me` | Bearer | Perfil del usuario autenticado |

El resto del panel (`/api/business`, `/api/catalog`, `/api/conversations`, etc.) también exige Bearer.

---

## 2. Registro

### `POST /api/auth/register` → **201**

**Request**

```json
{
  "email": "dueño@negocio.com",
  "password": "Demo1234!",
  "name": "Ana Pérez",
  "businessName": "Barbería Centro",
  "timezone": "America/Mexico_City",
  "evolutionInstanceName": "barberia-centro"
}
```

**Response**

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "clx...",
    "businessId": "clx...",
    "email": "dueño@negocio.com",
    "name": "Ana Pérez",
    "role": "OWNER"
  }
}
```

Nunca se devuelve `passwordHash`.

### Errores frecuentes

| Status | Código | Cuándo |
|--------|--------|--------|
| 400 | `VALIDATION_ERROR` | Body inválido (Zod) |
| 409 | `EMAIL_TAKEN` | Email ya registrado |
| 409 | `EVOLUTION_INSTANCE_TAKEN` | Nombre de instancia Evolution en uso |
| 429 | `RATE_LIMITED` | Demasiados intentos |

---

## 3. Login

### `POST /api/auth/login` → **200**

**Request**

```json
{
  "email": "demo@barberia.test",
  "password": "Demo1234!"
}
```

**Response:** igual que register (`accessToken` + `user`).

### Errores frecuentes

| Status | Código | Cuándo |
|--------|--------|--------|
| 400 | `VALIDATION_ERROR` | Email inválido o password con menos de 8 caracteres |
| 401 | `INVALID_CREDENTIALS` | Email o password incorrectos (mensaje genérico; no revela si el email existe) |
| 429 | `RATE_LIMITED` | Demasiados intentos |

---

## 4. Política de password

### Registro (obligatorio en backend)

El formulario de registro debe validar **antes** de enviar:

- Mínimo **8** caracteres
- Al menos **una minúscula** (`a-z`)
- Al menos **una mayúscula** (`A-Z`)
- Al menos **un número** (`0-9`)
- Símbolo: **recomendado** en UX, **no obligatorio** en el API

Ejemplo válido: `Demo1234!`, `MiClave99`

### Login

El backend solo exige mínimo 8 caracteres en el body. La contraseña almacenada ya pasó la política de registro.

---

## 5. Access token (Bearer)

Tras login/register, guarda `accessToken` (memoria + `sessionStorage`/`localStorage` según tu criterio de seguridad).

En **todas** las peticiones protegidas:

```http
Authorization: Bearer <accessToken>
```

### Ejemplo con `fetch`

```ts
const res = await fetch(`${API_URL}/api/users/me`, {
  headers: {
    Authorization: `Bearer ${accessToken}`,
  },
});
```

### Errores de auth en rutas protegidas

| Status | Código | Cuándo |
|--------|--------|--------|
| 401 | `UNAUTHORIZED` | Falta header, formato inválido, token expirado/inválido, o usuario inexistente |

---

## 6. Expiración (15 minutos) y UX

- El access token dura **15 minutos**.
- **No hay refresh token** todavía: al expirar, el usuario debe volver a hacer login.
- Recomendaciones de UX:
  1. Guardar el momento de login o decodificar `exp` del JWT (sin verificar firma en cliente; solo para UI).
  2. Si una petición protegida responde `401` / `UNAUTHORIZED`, limpiar sesión local y redirigir a `/login`.
  3. Mostrar aviso suave cerca del minuto 14–15 si quieres (opcional).
  4. No inventar un endpoint de refresh: aún no existe.

---

## 7. Rate limits

| Ámbito | Límite | Ventana |
|--------|--------|---------|
| Global `/api/*` | 100 peticiones / IP | 15 min |
| Auth `/api/auth/login` y `/register` | **10** peticiones / IP | 15 min |

Al superar el límite:

- Status **429**
- Body típico:

```json
{
  "error": {
    "code": "RATE_LIMITED",
    "message": "Demasiados intentos. Intenta de nuevo más tarde."
  }
}
```

**UX:** deshabilitar el botón de login/register unos minutos, mostrar mensaje claro y evitar reintentos automáticos agresivos.

---

## 8. CORS y `PANEL_ORIGIN`

- En **production**, el backend exige `PANEL_ORIGIN` (URL válida, ej. `https://panel.tudominio.com`).
- El origin del panel (protocolo + host + puerto) **debe coincidir** con ese valor.
- En development, si `PANEL_ORIGIN` no está definido, CORS queda permisivo; aun así conviene fijarlo a `http://localhost:5173` (o el puerto de Vite).

Configura en el frontend algo como `VITE_API_URL=http://localhost:3000` y alinea el origen con el backend.

---

## 9. Forma de errores de validación (Zod)

Status **400**, código `VALIDATION_ERROR`:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "details": {
      "formErrors": [],
      "fieldErrors": {
        "password": [
          "La contraseña debe incluir al menos una letra mayúscula"
        ],
        "email": ["Email inválido"]
      }
    }
  }
}
```

Muestra `fieldErrors` junto a cada input del formulario.

---

## 10. Perfil autenticado

### `GET /api/users/me` → **200**

```json
{
  "id": "clx...",
  "businessId": "clx...",
  "email": "demo@barberia.test",
  "name": "Dueño Demo",
  "role": "OWNER"
}
```

Útil al montar el panel: validar sesión y cargar `businessId` / `role`.

---

## 11. Checklist de implementación frontend

- [ ] Formulario de registro con validación de password fuerte (min 8 + mayúscula + minúscula + número)
- [ ] Formulario de login (email + password ≥ 8)
- [ ] Guardar `accessToken` y `user` tras login/register
- [ ] Adjuntar `Authorization: Bearer …` en el cliente HTTP
- [ ] Interceptor: ante `401`/`UNAUTHORIZED`, limpiar sesión y ir a login
- [ ] Manejar `VALIDATION_ERROR` con `fieldErrors` en los forms
- [ ] Manejar `INVALID_CREDENTIALS`, `EMAIL_TAKEN`, `EVOLUTION_INSTANCE_TAKEN`
- [ ] Manejar `429` / `RATE_LIMITED` con mensaje amigable
- [ ] Aviso o redirect cuando el token expire (~15 min; sin refresh aún)
- [ ] `VITE_API_URL` (o equivalente) + origin alineado con `PANEL_ORIGIN` en prod

---

## 12. Lo que aún no existe

No implementes contra estos endpoints (no están):

- Refresh token / renovación silenciosa
- Logout en servidor / invalidación de token
- “Olvidé mi contraseña”
- MFA / roles en middleware distinto de lo que ya filtra el token

Cuando existan, se documentarán aparte.
