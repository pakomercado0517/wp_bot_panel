import { api } from '@/api/client';
export function login(payload) {
    return api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
        auth: false,
    });
}
export function register(payload, operatorKey) {
    return api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
        auth: false,
        headers: {
            'X-Operator-Key': operatorKey,
        },
    });
}
export function refreshTokens(refreshToken) {
    return api('/api/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
        auth: false,
    });
}
export function logoutServer(refreshToken) {
    return api('/api/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
        auth: false,
    });
}
export function verifyEmail(token) {
    return api('/api/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token }),
        auth: false,
    });
}
export function resendVerification(email) {
    return api('/api/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email }),
        auth: false,
    });
}
export function forgotPassword(email) {
    return api('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
        auth: false,
    });
}
export function resetPassword(token, password) {
    return api('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password }),
        auth: false,
    });
}
export function getMe(token) {
    return api('/api/users/me', {
        method: 'GET',
        token,
    });
}
