import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { AlertTriangle, CalendarDays, LogOut, Mail, MessagesSquare, Scissors, Store, } from 'lucide-react';
import { resendVerification } from '@/api/auth';
import { ApiHealthBanner } from '@/components/api-health-banner';
import { useAuth } from '@/features/auth/auth-context';
import { WhatsappReconnect } from '@/features/business/whatsapp-reconnect';
import { cn } from '@/lib/utils';
import { paths } from '@/routes/paths';
const navItems = [
    {
        to: paths.panel.conversations,
        label: 'Conversaciones',
        icon: MessagesSquare,
        end: false,
    },
    {
        to: paths.panel.catalog,
        label: 'Servicios',
        icon: Scissors,
        end: false,
    },
    {
        to: paths.panel.agenda,
        label: 'Agenda',
        icon: CalendarDays,
        end: false,
    },
    {
        to: paths.panel.business,
        label: 'Negocio',
        icon: Store,
        end: false,
    },
];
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
    return (_jsxs("div", { className: "flex h-svh overflow-hidden bg-light-surface font-body text-light-on-surface antialiased", children: [_jsxs("aside", { className: "flex h-full w-60 shrink-0 flex-col border-r border-light-outline-variant bg-light-surface-container-low", children: [_jsxs("div", { className: "flex shrink-0 items-center gap-gutter-sm border-b border-light-outline-variant/70 px-gutter-md py-gutter-lg", children: [_jsx("div", { className: "flex size-9 shrink-0 items-center justify-center rounded bg-light-primary text-light-on-primary", children: _jsx(MessagesSquare, { className: "size-5", "aria-hidden": true }) }), _jsx("span", { className: "font-headline text-headline-sm text-light-on-surface", children: "WP Bot Panel" })] }), _jsx("nav", { className: "flex min-h-0 flex-1 flex-col gap-gutter-xs overflow-y-auto px-gutter-sm py-gutter-md", "aria-label": "Principal", children: navItems.map((item) => {
                            const Icon = item.icon;
                            return (_jsxs(NavLink, { to: item.to, end: item.end, className: ({ isActive }) => cn('flex items-center gap-gutter-sm rounded px-gutter-md py-gutter-sm transition-colors duration-state-change ease-state-change', isActive
                                    ? 'bg-light-primary-container text-light-on-primary-container'
                                    : 'text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface'), children: [_jsx(Icon, { className: "size-5 shrink-0", "aria-hidden": true }), _jsx("span", { className: "flex-1 font-label text-label-lg", children: item.label })] }, item.to));
                        }) }), _jsxs("div", { className: "flex shrink-0 flex-col gap-gutter-sm border-t border-light-outline-variant/70 px-gutter-md py-gutter-md", children: [_jsxs("div", { className: "flex items-center gap-gutter-sm", children: [_jsx("div", { className: "flex size-9 shrink-0 items-center justify-center rounded-full bg-light-secondary-container font-label text-label-md text-light-on-secondary-container", children: initials }), _jsxs("div", { className: "min-w-0", children: [_jsx("p", { className: "truncate font-title text-title-md text-light-on-surface", children: displayName }), displayEmail ? (_jsx("p", { className: "truncate font-body text-body-sm text-light-on-surface-variant", children: displayEmail })) : null] })] }), _jsxs("button", { type: "button", onClick: logout, className: "inline-flex items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container hover:text-light-on-surface", children: [_jsx(LogOut, { className: "size-4", "aria-hidden": true }), "Cerrar sesi\u00F3n"] })] })] }), _jsxs("div", { className: "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden", children: [_jsx(ApiHealthBanner, {}), user && user.emailVerified === false ? (_jsxs("div", { role: "status", className: "flex shrink-0 flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant/60 bg-light-secondary-container/60 px-gutter-lg py-gutter-sm text-light-on-secondary-container", children: [_jsxs("div", { className: "flex items-center gap-gutter-sm", children: [_jsx(Mail, { className: "size-4 shrink-0", "aria-hidden": true }), _jsx("p", { className: "font-body text-body-sm", children: resendState === 'sent'
                                            ? `Te enviamos un nuevo correo de verificación a ${user.email}.`
                                            : `Tu correo (${user.email}) aún no está verificado.` })] }), resendState !== 'sent' ? (_jsx("button", { type: "button", disabled: resendState === 'sending', onClick: () => {
                                    void handleResendVerification();
                                }, className: "rounded border border-light-on-secondary-container/30 px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-state-change ease-state-change hover:bg-light-on-secondary-container/10 disabled:opacity-60", children: resendState === 'sending'
                                    ? 'Enviando…'
                                    : 'Reenviar verificación' })) : null] })) : null, _jsx(WhatsappReconnect, {}), sessionExpiringSoon ? (_jsxs("div", { role: "status", className: "flex shrink-0 flex-wrap items-center justify-between gap-gutter-sm border-b border-warning/30 bg-warning-container px-gutter-lg py-gutter-sm text-on-warning-container", children: [_jsxs("div", { className: "flex items-center gap-gutter-sm", children: [_jsx(AlertTriangle, { className: "size-4 shrink-0", "aria-hidden": true }), _jsx("p", { className: "font-body text-body-sm", children: "Tu sesi\u00F3n est\u00E1 por expirar. Vuelve a iniciar sesi\u00F3n para no perder cambios." })] }), _jsx("button", { type: "button", onClick: logout, className: "rounded bg-warning px-gutter-sm py-gutter-xs font-label text-label-md text-on-warning transition-opacity duration-state-change ease-state-change hover:opacity-90", children: "Reiniciar sesi\u00F3n" })] })) : null, _jsx(Outlet, {})] })] }));
}
