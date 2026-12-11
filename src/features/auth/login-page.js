import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, MessagesSquare } from 'lucide-react';
import { login } from '@/api/auth';
import { ApiHealthBanner } from '@/components/api-health-banner';
import { useAuth } from '@/features/auth/auth-context';
import { getAuthFieldErrors, getAuthSubmitError, getRateLimitCooldownMs, isRateLimited, } from '@/features/auth/auth-errors';
import { loginDefaultValues, loginSchema, } from '@/features/auth/login-schema';
import { usePasswordVisibility } from '@/features/auth/use-password-visibility';
import { PANEL_HOME, paths } from '@/routes/paths';
const fieldClassName = 'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive';
function readAltaReady(state) {
    if (typeof state !== 'object' || state === null || !('altaReady' in state)) {
        return null;
    }
    const ready = state.altaReady;
    if (typeof ready !== 'object' || ready === null) {
        return null;
    }
    if (!('businessName' in ready) || !('email' in ready)) {
        return null;
    }
    const { businessName, email } = ready;
    if (typeof businessName !== 'string' || typeof email !== 'string') {
        return null;
    }
    if (!businessName || !email) {
        return null;
    }
    return { businessName, email };
}
export function LoginPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const altaReady = readAltaReady(location.state);
    const [searchParams] = useSearchParams();
    const { establishSession } = useAuth();
    const passwordVisibility = usePasswordVisibility();
    const [submitError, setSubmitError] = useState(null);
    const [isCoolingDown, setIsCoolingDown] = useState(false);
    const { register, handleSubmit, setError, formState: { errors, isSubmitting }, } = useForm({
        resolver: zodResolver(loginSchema),
        defaultValues: loginDefaultValues,
    });
    useEffect(() => {
        if (!isCoolingDown) {
            return;
        }
        const timer = window.setTimeout(() => setIsCoolingDown(false), getRateLimitCooldownMs());
        return () => window.clearTimeout(timer);
    }, [isCoolingDown]);
    async function onSubmit(values) {
        setSubmitError(null);
        try {
            const data = await login(values);
            establishSession(data.accessToken, data.user, data.refreshToken);
            const from = searchParams.get('from');
            const destination = from && from.startsWith(paths.panel.root) ? from : PANEL_HOME;
            void navigate(destination, { replace: true });
        }
        catch (error) {
            const fieldErrors = getAuthFieldErrors(error);
            for (const [field, message] of Object.entries(fieldErrors)) {
                if (field === 'email' || field === 'password') {
                    setError(field, { message });
                }
            }
            setSubmitError(getAuthSubmitError(error));
            if (isRateLimited(error)) {
                setIsCoolingDown(true);
            }
        }
    }
    return (_jsx("main", { className: "flex min-h-screen flex-col items-center justify-center bg-light-surface p-gutter-lg font-body text-light-on-surface antialiased", children: _jsxs("div", { className: "flex w-full max-w-md flex-col gap-gutter-lg", children: [_jsxs(Link, { to: paths.home, className: "flex items-center justify-center gap-gutter-sm transition-opacity duration-state-change ease-state-change hover:opacity-80", children: [_jsx("span", { className: "flex size-9 shrink-0 items-center justify-center rounded bg-light-primary text-light-on-primary", children: _jsx(MessagesSquare, { className: "size-5", "aria-hidden": true }) }), _jsx("span", { className: "font-headline text-headline-sm text-light-on-surface", children: "WP Bot Panel" })] }), _jsxs("section", { "aria-labelledby": "login-heading", className: "flex flex-col gap-gutter-lg rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl", children: [_jsx(ApiHealthBanner, { className: "rounded border" }), _jsxs("header", { className: "flex flex-col gap-gutter-xs", children: [_jsx("h1", { id: "login-heading", className: "font-headline text-headline-md text-light-on-surface", children: "Inicia sesi\u00F3n en tu negocio" }), _jsx("p", { className: "text-pretty font-body text-body-md text-light-on-surface-variant", children: "Revisa tus conversaciones de WhatsApp, toma el control cuando haga falta y mant\u00E9n tus servicios al d\u00EDa." })] }), altaReady ? (_jsxs("p", { className: "rounded bg-light-primary-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-primary-container", role: "status", children: ["Todo est\u00E1 bien. WhatsApp de ", altaReady.businessName, " qued\u00F3 conectado. Entra con ", altaReady.email, "."] })) : null, _jsxs("form", { className: "flex flex-col gap-gutter-md", onSubmit: handleSubmit(onSubmit), noValidate: true, children: [_jsxs("div", { className: "flex flex-col gap-gutter-xs", children: [_jsx("label", { htmlFor: "login-email", className: "font-label text-label-lg text-light-on-surface", children: "Correo electr\u00F3nico" }), _jsx("input", { id: "login-email", type: "email", autoComplete: "email", placeholder: "demo@barberia.test", "aria-invalid": errors.email ? true : undefined, className: fieldClassName, ...register('email') }), errors.email ? (_jsx("p", { className: "font-body text-body-sm text-destructive", role: "alert", children: errors.email.message })) : null] }), _jsxs("div", { className: "flex flex-col gap-gutter-xs", children: [_jsxs("div", { className: "flex items-center justify-between gap-gutter-sm", children: [_jsx("label", { htmlFor: "login-password", className: "font-label text-label-lg text-light-on-surface", children: "Contrase\u00F1a" }), _jsx(Link, { to: paths.forgotPassword, className: "font-label text-label-md text-light-primary hover:underline", children: "\u00BFOlvidaste tu contrase\u00F1a?" })] }), _jsxs("div", { className: "relative flex items-center", children: [_jsx("input", { id: "login-password", type: passwordVisibility.inputType, autoComplete: "current-password", placeholder: "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022", "aria-invalid": errors.password ? true : undefined, className: `${fieldClassName} pr-10`, ...register('password') }), _jsx("button", { type: "button", onClick: passwordVisibility.toggle, className: "absolute right-2 inline-flex size-8 items-center justify-center rounded text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary", "aria-label": passwordVisibility.visible
                                                        ? 'Ocultar contraseña'
                                                        : 'Mostrar contraseña', children: passwordVisibility.visible ? (_jsx(EyeOff, { className: "size-[18px]", "aria-hidden": true })) : (_jsx(Eye, { className: "size-[18px]", "aria-hidden": true })) })] }), errors.password ? (_jsx("p", { className: "font-body text-body-sm text-destructive", role: "alert", children: errors.password.message })) : null] }), submitError ? (_jsx("p", { className: "rounded bg-destructive/10 px-gutter-md py-gutter-sm font-body text-body-sm text-destructive", role: "alert", children: submitError })) : null, _jsx("button", { type: "submit", disabled: isSubmitting || isCoolingDown, className: "mt-gutter-xs inline-flex w-full items-center justify-center gap-gutter-sm rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-60", children: isCoolingDown
                                        ? 'Espera un momento…'
                                        : isSubmitting
                                            ? 'Entrando…'
                                            : 'Iniciar sesión' })] }), _jsx("p", { className: "border-t border-light-outline-variant pt-gutter-md text-center font-body text-body-sm text-light-on-surface-variant", children: "Si a\u00FAn no tienes acceso, quien opera el servicio da de alta tu negocio." })] })] }) }));
}
