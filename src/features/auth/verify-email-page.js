import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { MessagesSquare } from 'lucide-react';
import { verifyEmail } from '@/api/auth';
import { useAuth } from '@/features/auth/auth-context';
import { getAuthSubmitError } from '@/features/auth/auth-errors';
import { PANEL_HOME, paths } from '@/routes/paths';
export function VerifyEmailPage() {
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token')?.trim() ?? '';
    const { isAuthenticated, refreshUser } = useAuth();
    const [state, setState] = useState(token ? 'loading' : 'error');
    const [errorMessage, setErrorMessage] = useState(token ? '' : 'El enlace no contiene un token de verificación.');
    useEffect(() => {
        if (!token) {
            return;
        }
        let cancelled = false;
        void (async () => {
            try {
                await verifyEmail(token);
                if (!cancelled) {
                    setState('success');
                    if (isAuthenticated) {
                        void refreshUser();
                    }
                }
            }
            catch (error) {
                if (!cancelled) {
                    setState('error');
                    setErrorMessage(getAuthSubmitError(error));
                }
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [token, isAuthenticated, refreshUser]);
    return (_jsx("main", { className: "flex min-h-screen flex-col items-center justify-center bg-light-surface p-gutter-lg font-body text-light-on-surface antialiased", children: _jsxs("div", { className: "flex w-full max-w-md flex-col gap-gutter-lg", children: [_jsxs(Link, { to: paths.home, className: "flex items-center justify-center gap-gutter-sm transition-opacity duration-state-change ease-state-change hover:opacity-80", children: [_jsx("span", { className: "flex size-9 shrink-0 items-center justify-center rounded bg-light-primary text-light-on-primary", children: _jsx(MessagesSquare, { className: "size-5", "aria-hidden": true }) }), _jsx("span", { className: "font-headline text-headline-sm text-light-on-surface", children: "WP Bot Panel" })] }), _jsxs("section", { "aria-labelledby": "verify-heading", className: "flex flex-col gap-gutter-md rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl text-center", children: [_jsx("h1", { id: "verify-heading", className: "font-headline text-headline-md text-light-on-surface", children: "Verificaci\u00F3n de correo" }), state === 'loading' ? (_jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "Verificando tu correo\u2026" })) : state === 'success' ? (_jsxs(_Fragment, { children: [_jsx("p", { className: "rounded bg-success-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-success-container", role: "status", children: "Tu correo qued\u00F3 verificado correctamente." }), _jsx(Link, { to: isAuthenticated ? PANEL_HOME : paths.login, className: "inline-flex w-full items-center justify-center rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90", children: isAuthenticated ? 'Ir al panel' : 'Iniciar sesión' })] })) : (_jsxs(_Fragment, { children: [_jsx("p", { className: "rounded bg-destructive/10 px-gutter-md py-gutter-sm font-body text-body-sm text-destructive", role: "alert", children: errorMessage }), _jsx(Link, { to: isAuthenticated ? PANEL_HOME : paths.login, className: "font-label text-label-md text-light-primary hover:underline", children: isAuthenticated ? 'Volver al panel' : 'Ir a iniciar sesión' })] }))] })] }) }));
}
