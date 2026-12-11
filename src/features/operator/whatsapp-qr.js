import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { connectOperatorWhatsapp } from '@/api/operator';
import { ApiRequestError } from '@/api/client';
import { queryKeys } from '@/api/query-keys';
import { getAuthSubmitError, getRateLimitCooldownMs, isRateLimited, } from '@/features/auth/auth-errors';
const QR_POLL_MS = 10_000;
function pollInterval(state, error) {
    if (state === 'open') {
        return false;
    }
    if (!(error instanceof ApiRequestError)) {
        return QR_POLL_MS;
    }
    if (isRateLimited(error)) {
        return getRateLimitCooldownMs();
    }
    if (error.error.code === 'OPERATOR_UNAUTHORIZED' ||
        error.error.code === 'VALIDATION_ERROR' ||
        error.error.code === 'BUSINESS_NOT_FOUND' ||
        error.error.code === 'API_PUBLIC_URL_REQUIRED') {
        return false;
    }
    return QR_POLL_MS;
}
function connectionMessage(error) {
    switch (error.error.code) {
        case 'API_PUBLIC_URL_REQUIRED':
            return 'El servidor no tiene la URL pública del API. Sin eso WhatsApp no puede avisar los mensajes.';
        case 'EVOLUTION_CONNECT_FAILED':
            return 'Evolution no respondió. Volvemos a intentar.';
        case 'BUSINESS_NOT_FOUND':
            return 'No se encontró el negocio.';
        case 'VALIDATION_ERROR':
            return 'Faltan datos del negocio para conectar WhatsApp.';
        default:
            return getAuthSubmitError(error);
    }
}
export function WhatsappQr({ businessId, businessName, operatorKey, onOperatorUnauthorized, onConnected, }) {
    const connectionQuery = useQuery({
        queryKey: queryKeys.operator.whatsapp(businessId),
        queryFn: () => connectOperatorWhatsapp(businessId, operatorKey),
        retry: false,
        staleTime: 0,
        refetchIntervalInBackground: true,
        refetchInterval: (query) => pollInterval(query.state.data?.state, query.state.error),
    });
    const connected = connectionQuery.data?.state === 'open';
    useEffect(() => {
        if (connectionQuery.error instanceof ApiRequestError &&
            connectionQuery.error.error.code === 'OPERATOR_UNAUTHORIZED') {
            onOperatorUnauthorized();
        }
    }, [connectionQuery.error, onOperatorUnauthorized]);
    useEffect(() => {
        if (connected) {
            onConnected();
        }
    }, [connected, onConnected]);
    const connection = connectionQuery.data;
    const error = connectionQuery.error instanceof ApiRequestError
        ? connectionQuery.error
        : null;
    return (_jsxs("div", { className: "mb-gutter-lg flex flex-col items-center gap-gutter-sm rounded border border-light-outline-variant/70 bg-light-surface px-gutter-md py-gutter-lg", children: [_jsxs("h2", { className: "self-start font-title text-title-md text-light-on-surface", children: ["WhatsApp de ", businessName] }), connection?.state === 'open' ? (_jsx("p", { className: "self-start font-body text-body-md text-light-on-surface", role: "status", children: "El n\u00FAmero qued\u00F3 conectado." })) : (_jsx("p", { className: "self-start font-body text-body-sm text-light-on-surface-variant", children: "Escanea el c\u00F3digo con WhatsApp del negocio. Se actualiza solo." })), connectionQuery.isPending ? (_jsx("p", { className: "font-body text-body-sm text-light-on-surface-variant", role: "status", children: "Preparando el c\u00F3digo QR\u2026" })) : null, connection && connection.state !== 'open' && connection.qr ? (_jsx("img", { src: connection.qr, alt: "C\u00F3digo QR de WhatsApp", className: "size-64 bg-white p-2" })) : null, connection && connection.state !== 'open' && !connection.qr && !error ? (_jsx("p", { className: "font-body text-body-sm text-light-on-surface-variant", role: "status", children: "Preparando el c\u00F3digo QR\u2026" })) : null, error && error.error.code !== 'OPERATOR_UNAUTHORIZED' ? (_jsx("p", { className: "self-stretch rounded bg-destructive/10 px-gutter-md py-gutter-sm font-body text-body-sm text-destructive", role: "alert", children: connectionMessage(error) })) : null] }));
}
