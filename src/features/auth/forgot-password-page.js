import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { MessagesSquare } from 'lucide-react';
import { forgotPassword } from '@/api/auth';
import { ApiHealthBanner } from '@/components/api-health-banner';
import { getAuthSubmitError } from '@/features/auth/auth-errors';
import { paths } from '@/routes/paths';
const forgotSchema = z.object({
    email: z.email('Ingresa un email válido'),
});
const fieldClassName = 'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive';
export function ForgotPasswordPage() {
    const [submitError, setSubmitError] = useState(null);
    const [sentMessage, setSentMessage] = useState(null);
    const { register, handleSubmit, formState: { errors, isSubmitting }, } = useForm({
        resolver: zodResolver(forgotSchema),
        defaultValues: { email: '' },
    });
    async function onSubmit(values) {
        setSubmitError(null);
        setSentMessage(null);
        try {
            const res = await forgotPassword(values.email);
            setSentMessage(res.message ||
                'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.');
        }
        catch (error) {
            setSubmitError(getAuthSubmitError(error));
        }
    }
    return (_jsx("main", { className: "flex min-h-screen flex-col items-center justify-center bg-light-surface p-gutter-lg font-body text-light-on-surface antialiased", children: _jsxs("div", { className: "flex w-full max-w-md flex-col gap-gutter-lg", children: [_jsxs(Link, { to: paths.home, className: "flex items-center justify-center gap-gutter-sm transition-opacity duration-state-change ease-state-change hover:opacity-80", children: [_jsx("span", { className: "flex size-9 shrink-0 items-center justify-center rounded bg-light-primary text-light-on-primary", children: _jsx(MessagesSquare, { className: "size-5", "aria-hidden": true }) }), _jsx("span", { className: "font-headline text-headline-sm text-light-on-surface", children: "WP Bot Panel" })] }), _jsxs("section", { "aria-labelledby": "forgot-heading", className: "flex flex-col gap-gutter-lg rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl", children: [_jsx(ApiHealthBanner, { className: "rounded border" }), _jsxs("header", { className: "flex flex-col gap-gutter-xs", children: [_jsx("h1", { id: "forgot-heading", className: "font-headline text-headline-md text-light-on-surface", children: "Recuperar contrase\u00F1a" }), _jsx("p", { className: "text-pretty font-body text-body-md text-light-on-surface-variant", children: "Ingresa tu correo y te enviaremos un enlace para crear una nueva contrase\u00F1a." })] }), _jsxs("form", { className: "flex flex-col gap-gutter-md", onSubmit: handleSubmit(onSubmit), noValidate: true, children: [_jsxs("div", { className: "flex flex-col gap-gutter-xs", children: [_jsx("label", { htmlFor: "forgot-email", className: "font-label text-label-lg text-light-on-surface", children: "Correo electr\u00F3nico" }), _jsx("input", { id: "forgot-email", type: "email", autoComplete: "email", placeholder: "tu@negocio.com", "aria-invalid": errors.email ? true : undefined, className: fieldClassName, ...register('email') }), errors.email ? (_jsx("p", { className: "font-body text-body-sm text-destructive", role: "alert", children: errors.email.message })) : null] }), submitError ? (_jsx("p", { className: "rounded bg-destructive/10 px-gutter-md py-gutter-sm font-body text-body-sm text-destructive", role: "alert", children: submitError })) : null, sentMessage ? (_jsx("p", { className: "rounded bg-success-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-success-container", role: "status", children: sentMessage })) : null, _jsx("button", { type: "submit", disabled: isSubmitting, className: "mt-gutter-xs inline-flex w-full items-center justify-center rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60", children: isSubmitting ? 'Enviando…' : 'Enviar enlace' })] }), _jsx("div", { className: "flex items-center justify-center border-t border-light-outline-variant pt-gutter-md", children: _jsx(Link, { to: paths.login, className: "font-label text-label-md text-light-primary hover:underline", children: "Volver a iniciar sesi\u00F3n" }) })] })] }) }));
}
