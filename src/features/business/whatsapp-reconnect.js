import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Unplug, X } from 'lucide-react';
import { connectBusinessWhatsapp, getBusinessWhatsapp, } from '@/api/business';
import { ApiRequestError } from '@/api/client';
import { queryKeys } from '@/api/query-keys';
import { getAuthSubmitError, getRateLimitCooldownMs, isRateLimited, } from '@/features/auth/auth-errors';
const STATUS_POLL_MS = 60_000;
const CONNECTION_POLL_MS = 10_000;
function connectionPollInterval(state, error) {
    if (state === 'open') {
        return false;
    }
    if (!(error instanceof ApiRequestError)) {
        return CONNECTION_POLL_MS;
    }
    if (isRateLimited(error)) {
        return getRateLimitCooldownMs();
    }
    if (error.error.code === 'API_PUBLIC_URL_REQUIRED') {
        return false;
    }
    return CONNECTION_POLL_MS;
}
function connectionMessage(error) {
    switch (error.error.code) {
        case 'API_PUBLIC_URL_REQUIRED':
            return 'Falta la URL pública del API. Es un fallo del servidor, no de tu número.';
        case 'EVOLUTION_CONNECT_FAILED':
            return 'Evolution no respondió. Volvemos a intentar.';
        case 'RATE_LIMITED':
            return 'Demasiadas consultas. Esperamos un momento y volvemos a pedir el código.';
        default:
            return getAuthSubmitError(error);
    }
}
function WhatsappReconnectDialog({ onClose }) {
    const queryClient = useQueryClient();
    const dialogRef = useRef(null);
    const connectionQuery = useQuery({
        queryKey: queryKeys.business.whatsappConnection(),
        queryFn: connectBusinessWhatsapp,
        retry: false,
        staleTime: 0,
        gcTime: 0,
        refetchIntervalInBackground: true,
        refetchInterval: (query) => connectionPollInterval(query.state.data?.state, query.state.error),
    });
    const connected = connectionQuery.data?.state === 'open';
    useEffect(() => {
        if (!connected) {
            return;
        }
        void queryClient.invalidateQueries({
            queryKey: queryKeys.business.whatsappStatus(),
        });
    }, [connected, queryClient]);
    useEffect(() => {
        const previouslyFocused = document.activeElement;
        dialogRef.current?.focus();
        function onKeyDown(event) {
            if (event.key === 'Escape') {
                onClose();
            }
        }
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('keydown', onKeyDown);
            if (previouslyFocused instanceof HTMLElement) {
                previouslyFocused.focus();
            }
        };
    }, [onClose]);
    const connection = connectionQuery.data;
    const error = connectionQuery.error instanceof ApiRequestError
        ? connectionQuery.error
        : null;
    const showQr = Boolean(connection && connection.state !== 'open' && connection.qr);
    return (_jsxs("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-light-on-surface/40 px-gutter-md", children: [_jsx("div", { className: "absolute inset-0", onClick: onClose }), _jsxs("div", { ref: dialogRef, role: "dialog", "aria-modal": "true", "aria-labelledby": "whatsapp-reconnect-title", "aria-describedby": "whatsapp-reconnect-description", tabIndex: -1, className: "relative flex w-full max-w-md flex-col gap-gutter-md rounded border border-light-outline-variant bg-light-surface px-gutter-lg py-gutter-lg shadow-lg outline-none", children: [_jsxs("div", { className: "flex items-start justify-between gap-gutter-sm", children: [_jsx("h2", { id: "whatsapp-reconnect-title", className: "font-title text-title-md text-light-on-surface", children: "Volver a vincular WhatsApp" }), _jsx("button", { type: "button", onClick: onClose, className: "inline-flex size-8 shrink-0 items-center justify-center rounded text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container hover:text-light-on-surface", "aria-label": "Cerrar", children: _jsx(X, { className: "size-4", "aria-hidden": true }) })] }), connected ? (_jsx("p", { id: "whatsapp-reconnect-description", className: "font-body text-body-md text-light-on-surface", role: "status", children: "El n\u00FAmero qued\u00F3 conectado." })) : (_jsx("p", { id: "whatsapp-reconnect-description", className: "font-body text-body-sm text-light-on-surface-variant", children: "Escanea el c\u00F3digo con el mismo n\u00FAmero del negocio, en WhatsApp \u2192 Dispositivos vinculados." })), connectionQuery.isPending ? (_jsx("p", { className: "font-body text-body-sm text-light-on-surface-variant", role: "status", children: "Preparando el c\u00F3digo QR\u2026" })) : null, showQr && connection?.qr ? (_jsx("img", { src: connection.qr, alt: "C\u00F3digo QR de WhatsApp", className: "mx-auto size-64 bg-white p-2" })) : null, connection && connection.state !== 'open' && !connection.qr && !error ? (_jsx("p", { className: "font-body text-body-sm text-light-on-surface-variant", role: "status", children: "Preparando el c\u00F3digo QR\u2026" })) : null, error ? (_jsx("p", { className: "rounded bg-destructive/10 px-gutter-md py-gutter-sm font-body text-body-sm text-destructive", role: "alert", children: connectionMessage(error) })) : null] })] }));
}
export function WhatsappReconnect() {
    const [dialogOpen, setDialogOpen] = useState(false);
    const closeDialog = useCallback(() => {
        setDialogOpen(false);
    }, []);
    const statusQuery = useQuery({
        queryKey: queryKeys.business.whatsappStatus(),
        queryFn: getBusinessWhatsapp,
        retry: false,
        refetchInterval: STATUS_POLL_MS,
    });
    const state = statusQuery.data?.state;
    const disconnected = state === 'close' || state === 'connecting';
    return (_jsxs(_Fragment, { children: [disconnected ? (_jsxs("div", { role: "status", className: "flex shrink-0 flex-wrap items-center justify-between gap-gutter-sm border-b border-warning/30 bg-warning-container px-gutter-lg py-gutter-sm text-on-warning-container", children: [_jsxs("div", { className: "flex min-w-0 items-center gap-gutter-sm", children: [_jsx(Unplug, { className: "size-4 shrink-0", "aria-hidden": true }), _jsx("p", { className: "font-body text-body-sm", children: "WhatsApp est\u00E1 desconectado. El bot no puede contestar." })] }), _jsx("button", { type: "button", onClick: () => {
                            setDialogOpen(true);
                        }, className: "rounded bg-warning px-gutter-sm py-gutter-xs font-label text-label-md text-on-warning transition-opacity duration-state-change ease-state-change hover:opacity-90", children: "Volver a vincular" })] })) : null, dialogOpen ? (_jsx(WhatsappReconnectDialog, { onClose: closeDialog })) : null] }));
}
