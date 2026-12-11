import { env } from '@/lib/env';
import { queryClient } from '@/lib/query-client';
import { isApiError } from '@/api/types';
import { clearSession, getAccessToken, getRefreshToken, setSession, } from '@/features/auth/session';
export class ApiRequestError extends Error {
    status;
    error;
    constructor(status, error) {
        super(error.message);
        this.name = 'ApiRequestError';
        this.status = status;
        this.error = error;
    }
}
let unauthorizedHandler = null;
let refreshPromise = null;
export function setUnauthorizedHandler(handler) {
    unauthorizedHandler = handler;
}
function handleUnauthorized() {
    clearSession();
    queryClient.clear();
    unauthorizedHandler?.();
}
async function tryRefreshTokens() {
    if (refreshPromise) {
        return refreshPromise;
    }
    const refreshToken = getRefreshToken();
    if (!refreshToken) {
        return null;
    }
    refreshPromise = (async () => {
        try {
            const res = await fetch(`${env.apiUrl}/api/auth/refresh`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refreshToken }),
            });
            if (!res.ok) {
                return null;
            }
            const data = (await res.json());
            setSession(data.accessToken, data.user, data.refreshToken);
            return data.accessToken;
        }
        catch {
            return null;
        }
        finally {
            refreshPromise = null;
        }
    })();
    return refreshPromise;
}
export async function api(path, options = {}) {
    const { token, auth = true, _retried = false, headers: initHeaders, ...rest } = options;
    const headers = new Headers(initHeaders);
    if (!headers.has('Content-Type') && rest.body !== undefined) {
        headers.set('Content-Type', 'application/json');
    }
    const bearer = token === undefined ? (auth ? getAccessToken() : null) : token;
    if (bearer) {
        headers.set('Authorization', `Bearer ${bearer}`);
    }
    const res = await fetch(`${env.apiUrl}${path}`, {
        ...rest,
        headers,
    });
    if (res.status === 204) {
        return undefined;
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
        const error = extractApiError(data, res.statusText);
        if (res.status === 401 &&
            auth &&
            (error.code === 'UNAUTHORIZED' || error.code === 'USER_NOT_FOUND')) {
            if (token === undefined && !_retried) {
                const nextToken = await tryRefreshTokens();
                if (nextToken) {
                    return api(path, { ...options, _retried: true });
                }
            }
            handleUnauthorized();
        }
        throw new ApiRequestError(res.status, error);
    }
    return data;
}
function extractApiError(data, fallbackStatusText) {
    if (typeof data === 'object' &&
        data !== null &&
        'error' in data &&
        isApiError(data.error)) {
        return data.error;
    }
    return {
        code: 'INTERNAL_ERROR',
        message: fallbackStatusText || 'Error de red',
    };
}
