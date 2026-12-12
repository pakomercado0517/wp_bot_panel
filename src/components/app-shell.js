import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { Outlet } from 'react-router';
import { AlertTriangle, LogOut, Mail } from 'lucide-react';
import { resendVerification } from '@/api/auth';
import { ApiHealthBanner } from '@/components/api-health-banner';
import { PanelNav } from '@/components/panel-nav';
import { useAuth } from '@/features/auth/auth-context';
import { WhatsappReconnect } from '@/features/business/whatsapp-reconnect';
function initialsFromName(name) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
        return '?';
    }
    if (parts.length === 1) {
        return parts[0].slice(0, 2).toUpperCase();
    }
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}
export function AppShell() {
    const { user, logout, status, sessionExpiringSoon } = useAuth();
    const [resendState, setResendState] = useState('idle');
    async function handleResendVerification() {
        if (!user?.email || resendState === 'sending') {
            return;
        }
        setResendState('sending');
        try {
            await resendVerification(user.email);
            setResendState('sent');
        }
        catch {
            setResendState('idle');
        }
    }
    const displayName = user?.name ?? (status === 'loading' ? '…' : 'Usuario');
    const displayEmail = user?.email ?? '';
    const initials = user ? initialsFromName(user.name) : '…';
    const navUser = {
        displayName,
        displayEmail,
        initials,
    };
    return (_jsxs("div", { className: "flex h-svh overflow-hidden bg-light-surface font-body text-light-on-surface antialiased", children: [_jsx(PanelNav, { variant: "sidebar", user: navUser, onLogout: logout, className: "hidden lg:flex" }), _jsxs("div", { className: "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden", children: [_jsx(ApiHealthBanner, {}), user && user.emailVerified === false ? (_jsxs("div", { role: "status", className: "flex shrink-0 flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant/60 bg-light-secondary-container/60 px-gutter-md py-gutter-sm text-light-on-secondary-container md:px-gutter-lg", children: [_jsxs("div", { className: "flex items-center gap-gutter-sm", children: [_jsx(Mail, { className: "size-4 shrink-0", "aria-hidden": true }), _jsx("p", { className: "font-body text-body-sm", children: resendState === 'sent'
                                            ? `Te enviamos un nuevo correo de verificación a ${user.email}.`
                                            : `Tu correo (${user.email}) aún no está verificado.` })] }), resendState !== 'sent' ? (_jsx("button", { type: "button", disabled: resendState === 'sending', onClick: () => {
                                    void handleResendVerification();
                                }, className: "rounded border border-light-on-secondary-container/30 px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-state-change ease-state-change hover:bg-light-on-secondary-container/10 disabled:opacity-60", children: resendState === 'sending'
                                    ? 'Enviando…'
                                    : 'Reenviar verificación' })) : null] })) : null, _jsx(WhatsappReconnect, {}), sessionExpiringSoon ? (_jsxs("div", { role: "status", className: "flex shrink-0 flex-wrap items-center justify-between gap-gutter-sm border-b border-warning/30 bg-warning-container px-gutter-md py-gutter-sm text-on-warning-container md:px-gutter-lg", children: [_jsxs("div", { className: "flex items-center gap-gutter-sm", children: [_jsx(AlertTriangle, { className: "size-4 shrink-0", "aria-hidden": true }), _jsx("p", { className: "font-body text-body-sm", children: "Tu sesi\u00F3n est\u00E1 por expirar. Vuelve a iniciar sesi\u00F3n para no perder cambios." })] }), _jsx("button", { type: "button", onClick: logout, className: "rounded bg-warning px-gutter-sm py-gutter-xs font-label text-label-md text-on-warning transition-opacity duration-state-change ease-state-change hover:opacity-90", children: "Reiniciar sesi\u00F3n" })] })) : null, _jsxs("div", { className: "flex shrink-0 items-center justify-between gap-gutter-sm border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-1.5 md:hidden", children: [_jsxs("div", { className: "flex min-w-0 items-center gap-gutter-sm", children: [_jsx("div", { className: "flex size-7 shrink-0 items-center justify-center rounded-full bg-light-surface-container-high font-label text-label-sm text-light-on-surface", children: initials }), _jsx("span", { className: "truncate font-title text-title-md text-light-on-surface", children: displayName })] }), _jsx("button", { type: "button", onClick: logout, "aria-label": "Cerrar sesi\u00F3n", className: "inline-flex size-8 shrink-0 items-center justify-center rounded text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low hover:text-light-on-surface", children: _jsx(LogOut, { className: "size-4", "aria-hidden": true }) })] }), _jsx(PanelNav, { variant: "bar", user: navUser, onLogout: logout, className: "hidden md:flex lg:hidden" }), _jsx("div", { className: "flex min-h-0 flex-1 flex-col overflow-hidden", children: _jsx(Outlet, {}) }), _jsx(PanelNav, { variant: "tabs", user: navUser, onLogout: logout, className: "md:hidden" })] })] }));
}
