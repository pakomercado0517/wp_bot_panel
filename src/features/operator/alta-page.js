import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, MessagesSquare } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { register as registerAccount } from '@/api/auth';
import { ApiRequestError } from '@/api/client';
import { ApiHealthBanner } from '@/components/api-health-banner';
import { getAuthFieldErrors, getAuthSubmitError, getRateLimitCooldownMs, isRateLimited, } from '@/features/auth/auth-errors';
import { detectBrowserTimezone, registerDefaultValues, registerSchema, } from '@/features/auth/register-schema';
import { usePasswordVisibility } from '@/features/auth/use-password-visibility';
import { WhatsappQr } from '@/features/operator/whatsapp-qr';
import { paths } from '@/routes/paths';
const fieldClassName = 'w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-md font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20';
const labelClassName = 'font-label text-label-md text-light-on-surface';
const errorClassName = 'font-body text-body-sm text-destructive';
export function AltaPage() {
    const navigate = useNavigate();
    const passwordVisibility = usePasswordVisibility();
    const [operatorKey, setOperatorKey] = useState(null);
    const [keyDraft, setKeyDraft] = useState('');
    const [keyError, setKeyError] = useState(null);
    const [submitError, setSubmitError] = useState(null);
    const [created, setCreated] = useState(null);
    const [isCoolingDown, setIsCoolingDown] = useState(false);
    const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting }, } = useForm({
        resolver: zodResolver(registerSchema),
        defaultValues: registerDefaultValues,
    });
    useEffect(() => {
        if (!isCoolingDown) {
            return;
        }
        const timer = window.setTimeout(() => setIsCoolingDown(false), getRateLimitCooldownMs());
        return () => window.clearTimeout(timer);
    }, [isCoolingDown]);
    const rejectOperatorKey = useCallback(() => {
        setOperatorKey(null);
        setKeyDraft('');
        setKeyError('La clave no coincide. Escríbela de nuevo.');
    }, []);
    const finishAlta = useCallback(() => {
        if (!created) {
            return;
        }
        void navigate(paths.login, {
            replace: true,
            state: {
                altaReady: {
                    businessName: created.businessName,
                    email: created.email,
                },
            },
        });
    }, [created, navigate]);
    function unlock(event) {
        event.preventDefault();
        const nextKey = keyDraft.trim();
        if (!nextKey) {
            setKeyError('Escribe la clave de operador.');
            return;
        }
        setKeyError(null);
        setOperatorKey(nextKey);
    }
    async function onSubmit(values) {
        if (!operatorKey) {
            return;
        }
        setSubmitError(null);
        setCreated(null);
        try {
            const data = await registerAccount({
                ...values,
                timezone: detectBrowserTimezone(),
            }, operatorKey);
            setCreated({
                businessId: data.user.businessId,
                ownerName: data.user.name,
                businessName: values.businessName,
                email: data.user.email,
            });
            reset(registerDefaultValues);
        }
        catch (error) {
            if (error instanceof ApiRequestError &&
                error.error.code === 'OPERATOR_UNAUTHORIZED') {
                rejectOperatorKey();
                return;
            }
            const fieldErrors = getAuthFieldErrors(error);
            for (const [field, message] of Object.entries(fieldErrors)) {
                if (field === 'name' ||
                    field === 'businessName' ||
                    field === 'email' ||
                    field === 'password') {
                    setError(field, { message });
                }
            }
            setSubmitError(getAuthSubmitError(error));
            if (isRateLimited(error)) {
                setIsCoolingDown(true);
            }
        }
    }
    return (_jsx("div", { className: "flex min-h-screen items-center justify-center bg-light-surface px-page-margin py-gutter-xl font-body text-light-on-surface", children: _jsxs("div", { className: "flex w-full max-w-lg flex-col gap-gutter-lg", children: [_jsxs(Link, { to: paths.home, className: "inline-flex items-center gap-gutter-sm self-start text-light-primary transition-opacity duration-state-change ease-state-change hover:opacity-80", children: [_jsx(MessagesSquare, { className: "size-6", "aria-hidden": true }), _jsx("span", { className: "font-headline text-title-lg", children: "WP Bot Panel" })] }), _jsxs("section", { className: "rounded-lg border border-light-outline-variant/60 bg-light-surface-container-lowest p-gutter-xl shadow-[0_1px_2px_color-mix(in_oklab,var(--color-light-on-surface)_6%,transparent)]", children: [_jsx(ApiHealthBanner, { className: "mb-gutter-md rounded border" }), operatorKey === null ? (_jsxs("form", { className: "flex flex-col gap-gutter-md", onSubmit: unlock, noValidate: true, children: [_jsxs("div", { className: "flex flex-col gap-gutter-sm", children: [_jsx("h1", { className: "font-headline text-headline-sm text-light-on-surface tracking-tight", children: "Alta de negocio" }), _jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "Escribe la clave de operador para dar de alta un negocio. La clave se queda en esta pesta\u00F1a y se olvida al cerrarla." })] }), _jsxs("div", { className: "flex flex-col gap-gutter-xs", children: [_jsx("label", { htmlFor: "operatorKey", className: labelClassName, children: "Clave de operador" }), _jsx("input", { id: "operatorKey", type: "password", autoComplete: "off", value: keyDraft, onChange: (event) => setKeyDraft(event.target.value), "aria-invalid": keyError ? true : undefined, className: fieldClassName }), keyError ? (_jsx("p", { className: errorClassName, role: "alert", children: keyError })) : null] }), _jsx("button", { type: "submit", className: "mt-gutter-sm w-full rounded-md bg-light-primary px-gutter-lg py-gutter-md font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/40", children: "Continuar" })] })) : created ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "mb-gutter-lg flex flex-col gap-gutter-sm", children: [_jsx("h1", { className: "font-headline text-headline-sm text-light-on-surface tracking-tight", children: "Conecta WhatsApp" }), _jsxs("p", { className: "font-body text-body-md text-light-on-surface-variant", children: [created.businessName, " ya tiene cuenta. ", created.ownerName, " entra con", ' ', created.email, ". Escanea el c\u00F3digo para dejar el n\u00FAmero conectado. El asistente queda apagado hasta que lo activen en el panel, cuando horarios y servicios ya est\u00E9n cargados."] })] }), _jsx(WhatsappQr, { businessId: created.businessId, businessName: created.businessName, operatorKey: operatorKey, onOperatorUnauthorized: rejectOperatorKey, onConnected: finishAlta })] })) : (_jsxs(_Fragment, { children: [_jsxs("div", { className: "mb-gutter-lg flex flex-col gap-gutter-sm", children: [_jsx("h1", { className: "font-headline text-headline-sm text-light-on-surface tracking-tight", children: "Alta de negocio" }), _jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "Crea la cuenta del due\u00F1o. Al terminar, esta pantalla muestra el c\u00F3digo para conectar WhatsApp." })] }), _jsxs("form", { className: "flex flex-col gap-gutter-md", onSubmit: handleSubmit(onSubmit), noValidate: true, children: [_jsxs("div", { className: "flex flex-col gap-gutter-xs", children: [_jsx("label", { htmlFor: "name", className: labelClassName, children: "Nombre del due\u00F1o" }), _jsx("input", { id: "name", type: "text", autoComplete: "name", placeholder: "Ana P\u00E9rez", "aria-invalid": errors.name ? true : undefined, className: fieldClassName, ...register('name') }), errors.name ? (_jsx("p", { className: errorClassName, children: errors.name.message })) : null] }), _jsxs("div", { className: "flex flex-col gap-gutter-xs", children: [_jsx("label", { htmlFor: "businessName", className: labelClassName, children: "Nombre del negocio" }), _jsx("input", { id: "businessName", type: "text", autoComplete: "organization", placeholder: "Barber\u00EDa Centro", "aria-invalid": errors.businessName ? true : undefined, className: fieldClassName, ...register('businessName') }), errors.businessName ? (_jsx("p", { className: errorClassName, children: errors.businessName.message })) : null] }), _jsxs("div", { className: "flex flex-col gap-gutter-xs", children: [_jsx("label", { htmlFor: "email", className: labelClassName, children: "Email del due\u00F1o" }), _jsx("input", { id: "email", type: "email", autoComplete: "off", placeholder: "dueno@negocio.com", "aria-invalid": errors.email ? true : undefined, className: fieldClassName, ...register('email') }), errors.email ? (_jsx("p", { className: errorClassName, children: errors.email.message })) : null] }), _jsxs("div", { className: "flex flex-col gap-gutter-xs", children: [_jsx("label", { htmlFor: "password", className: labelClassName, children: "Contrase\u00F1a" }), _jsxs("div", { className: "relative", children: [_jsx("input", { id: "password", type: passwordVisibility.inputType, autoComplete: "new-password", placeholder: "M\u00EDn. 8, may\u00FAscula, min\u00FAscula y n\u00FAmero", "aria-invalid": errors.password ? true : undefined, className: `${fieldClassName} pr-12`, ...register('password') }), _jsx("button", { type: "button", onClick: passwordVisibility.toggle, className: "absolute inset-y-0 right-0 inline-flex items-center px-gutter-md text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:text-light-on-surface", "aria-label": passwordVisibility.visible
                                                                ? 'Ocultar contraseña'
                                                                : 'Mostrar contraseña', children: passwordVisibility.visible ? (_jsx(EyeOff, { className: "size-5", "aria-hidden": true })) : (_jsx(Eye, { className: "size-5", "aria-hidden": true })) })] }), errors.password ? (_jsx("p", { className: errorClassName, children: errors.password.message })) : (_jsx("p", { className: "font-body text-body-sm text-light-on-surface-variant", children: "M\u00EDnimo 8 caracteres con may\u00FAscula, min\u00FAscula y n\u00FAmero." }))] }), submitError ? (_jsx("p", { className: "rounded bg-destructive/10 px-gutter-md py-gutter-sm font-body text-body-sm text-destructive", role: "alert", children: submitError })) : null, _jsx("button", { type: "submit", disabled: isSubmitting || isCoolingDown, className: "mt-gutter-sm w-full rounded-md bg-light-primary px-gutter-lg py-gutter-md font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/40 disabled:opacity-60", children: isCoolingDown
                                                ? 'Espera un momento…'
                                                : isSubmitting
                                                    ? 'Creando negocio…'
                                                    : 'Dar de alta' })] })] }))] })] }) }));
}
