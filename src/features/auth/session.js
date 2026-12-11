const ACCESS_TOKEN_KEY = 'wp_bot_access_token';
const REFRESH_TOKEN_KEY = 'wp_bot_refresh_token';
const USER_KEY = 'wp_bot_user';
export function getAccessToken() {
    return sessionStorage.getItem(ACCESS_TOKEN_KEY);
}
export function setAccessToken(token) {
    sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
}
export function clearAccessToken() {
    sessionStorage.removeItem(ACCESS_TOKEN_KEY);
}
export function getRefreshToken() {
    return sessionStorage.getItem(REFRESH_TOKEN_KEY);
}
export function setRefreshToken(token) {
    sessionStorage.setItem(REFRESH_TOKEN_KEY, token);
}
export function clearRefreshToken() {
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
}
export function getStoredUser() {
    const raw = sessionStorage.getItem(USER_KEY);
    if (!raw) {
        return null;
    }
    try {
        return JSON.parse(raw);
    }
    catch {
        sessionStorage.removeItem(USER_KEY);
        return null;
    }
}
export function setStoredUser(user) {
    sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}
export function clearStoredUser() {
    sessionStorage.removeItem(USER_KEY);
}
export function getSession() {
    const accessToken = getAccessToken();
    if (!accessToken) {
        return null;
    }
    return {
        accessToken,
        refreshToken: getRefreshToken(),
        user: getStoredUser(),
    };
}
export function setSession(accessToken, user, refreshToken) {
    setAccessToken(accessToken);
    setStoredUser(user);
    if (refreshToken !== undefined) {
        setRefreshToken(refreshToken);
    }
}
export function clearSession() {
    clearAccessToken();
    clearRefreshToken();
    clearStoredUser();
}
/** Decodifica `exp` del JWT solo para UX (sin verificar firma). */
export function getTokenExpiresAt(token) {
    try {
        const payload = token.split('.')[1];
        if (!payload) {
            return null;
        }
        const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
        const json = atob(normalized);
        const parsed = JSON.parse(json);
        return typeof parsed.exp === 'number' ? parsed.exp * 1000 : null;
    }
    catch {
        return null;
    }
}
export function isTokenExpired(token, skewMs = 5_000) {
    const expiresAt = getTokenExpiresAt(token);
    if (expiresAt == null) {
        return false;
    }
    return Date.now() >= expiresAt - skewMs;
}
export function hasValidSession() {
    const token = getAccessToken();
    const refreshToken = getRefreshToken();
    if (!token) {
        return Boolean(refreshToken);
    }
    if (isTokenExpired(token)) {
        if (refreshToken) {
            return true;
        }
        clearSession();
        return false;
    }
    return true;
}
