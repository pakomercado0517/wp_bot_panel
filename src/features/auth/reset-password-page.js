import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, MessagesSquare } from 'lucide-react';
import { resetPassword } from '@/api/auth';
import { ApiHealthBanner } from '@/components/api-health-banner';
import { getAuthSubmitError } from '@/features/auth/auth-errors';
import { strongPasswordSchema } from '@/features/auth/register-schema';
import { usePasswordVisibility } from '@/features/auth/use-password-visibility';
import { paths } from '@/routes/paths';
const resetSchema = z.object({
    password: strongPasswordSchema,
});
const fieldClassName = 'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive';
export function ResetPasswordPage() {
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token')?.trim() ?? '';
    const passwordVisibility = usePasswordVisibility();
    const [submitError, setSubmitError] = useState(null);
    const [done, setDone] = useState(false);
    const { register, handleSubmit, formState: { errors, isSubmitting }, } = useForm({
        resolver: zodResolver(resetSchema),
        defaultValues: { password: '' },
    });
    async function onSubmit(values) {
        if (!token) {
            setSubmitError('El enlace no contiene un token válido.');
            return;
        }
        setSubmitError(null);
        try {
            await resetPassword(token, values.password);
            setDone(true);
        }
        catch (error) {
            setSubmitError(getAuthSubmitError(error));
        }
    }
    return (_jsx("main", { className: "flex min-h-screen flex-col items-center justify-center bg-light-surface p-gutter-lg font-body text-light-on-surface antialiased", children: _jsxs("div", { className: "flex w-full max-w-md flex-col gap-gutter-lg", children: [_jsxs(Link, { to: paths.home, className: "flex items-center justify-center gap-gutter-sm transition-opacity duration-state-change ease-state-change hover:opacity-80", children: [_jsx("span", { className: "flex size-9 shrink-0 items-center justify-center rounded bg-light-primary text-light-on-primary", children: _jsx(MessagesSquare, { className: "size-5", "aria-hidden": true }) }), _jsx("span", { className: "font-headline text-headline-sm text-light-on-surface", children: "WP Bot Panel" })] }), _jsxs("section", { "aria-labelledby": "reset-heading", className: "flex flex-col gap-gutter-lg rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl", children: [_jsx(ApiHealthBanner, { className: "rounded border" }), _jsxs("header", { className: "flex flex-col gap-gutter-xs", children: [_jsx("h1", { id: "reset-heading", className: "font-headline text-headline-md text-light-on-surface", children: "Nueva contrase\u00F1a" }), _jsx("p", { className: "text-pretty font-body text-body-md text-light-on-surface-variant", children: "Elige una contrase\u00F1a segura para tu cuenta." })] }), done ? (_jsxs("div", { className: "flex flex-col gap-gutter-md", children: [_jsx("p", { className: "rounded bg-success-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-success-container", role: "status", children: "Tu contrase\u00F1a se actualiz\u00F3 correctamente. Ya puedes iniciar sesi\u00F3n." }), _jsx(Link, { to: paths.login, className: "inline-flex w-full items-center justify-center rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90", children: "Ir a iniciar sesi\u00F3n" })] })) : (_jsxs("form", { className: "flex flex-col gap-gutter-md", onSubmit: handleSubmit(onSubmit), noValidate: true, children: [_jsxs("div", { className: "flex flex-col gap-gutter-xs", children: [_jsx("label", { htmlFor: "reset-password", className: "font-label text-label-lg text-light-on-surface", children: "Contrase\u00F1a" }), _jsxs("div", { className: "relative flex items-center", children: [_jsx("input", { id: "reset-password", type: passwordVisibility.inputType, autoComplete: "new-password", placeholder: "M\u00EDn. 8, may\u00FAscula, min\u00FAscula y n\u00FAmero", "aria-invalid": errors.password ? true : undefined, className: `${fieldClassName} pr-10`, ...register('password') }), _jsx("button", { type: "button", onClick: passwordVisibility.toggle, className: "absolute right-2 inline-flex size-8 items-center justify-center rounded text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low", "aria-label": passwordVisibility.visible
                                                        ? 'Ocultar contraseña'
                                                        : 'Mostrar contraseña', children: passwordVisibility.visible ? (_jsx(EyeOff, { className: "size-[18px]", "aria-hidden": true })) : (_jsx(Eye, { className: "size-[18px]", "aria-hidden": true })) })] }), errors.password ? (_jsx("p", { className: "font-body text-body-sm text-destructive", role: "alert", children: errors.password.message })) : null] }), submitError ? (_jsx("p", { className: "rounded bg-destructive/10 px-gutter-md py-gutter-sm font-body text-body-sm text-destructive", role: "alert", children: submitError })) : null, _jsx("button", { type: "submit", disabled: isSubmitting || !token, className: "mt-gutter-xs inline-flex w-full items-center justify-center rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60", children: isSubmitting ? 'Guardando…' : 'Guardar contraseña' })] }))] })] }) }));
}
