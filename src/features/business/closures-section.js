import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ApiRequestError } from '@/api/client';
import { createClosure, deleteClosure, listClosures } from '@/api/closures';
import { queryKeys } from '@/api/query-keys';
import { getValidationFieldErrors } from '@/api/types';
import { formatDayHeading, todayInTimeZone, } from '@/features/agenda/appointment-time';
import { createClosureFormSchema, } from '@/features/business/closure-schema';
import { cn } from '@/lib/utils';
const fieldClassName = 'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive';
function toCreateBody(values) {
    const label = values.label.trim();
    if (label.length === 0) {
        return { date: values.date };
    }
    return { date: values.date, label };
}
function closureErrorMessage(error) {
    if (!(error instanceof ApiRequestError)) {
        return 'No se pudo completar la operación.';
    }
    switch (error.error.code) {
        case 'CLOSURE_DATE_TAKEN':
            return 'Esa fecha ya está cerrada.';
        case 'CLOSURE_NOT_FOUND':
            return 'Ese cierre ya no existe.';
        case 'VALIDATION_ERROR':
            return error.error.message || 'Revisa la fecha y la nota.';
        default:
            return error.error.message || 'Ocurrió un error.';
    }
}
function closureHeading(closure, today) {
    const day = formatDayHeading(closure.date, today);
    if (closure.label) {
        return `${day} · ${closure.label}`;
    }
    return day;
}
export function ClosuresSection({ timezone }) {
    const queryClient = useQueryClient();
    const today = todayInTimeZone(timezone);
    const schema = useMemo(() => createClosureFormSchema(today), [today]);
    const [formError, setFormError] = useState(null);
    const [listError, setListError] = useState(null);
    const closuresQuery = useQuery({
        queryKey: queryKeys.closures.list(),
        queryFn: listClosures,
    });
    const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting }, } = useForm({
        resolver: zodResolver(schema),
        defaultValues: { date: today, label: '' },
    });
    const createMutation = useMutation({
        mutationFn: createClosure,
        onSuccess: async () => {
            setFormError(null);
            reset({ date: today, label: '' });
            await queryClient.invalidateQueries({
                queryKey: queryKeys.closures.list(),
            });
        },
        onError: (error) => {
            if (error instanceof ApiRequestError) {
                const fieldErrors = getValidationFieldErrors(error.error);
                if (fieldErrors.date) {
                    setError('date', { message: fieldErrors.date });
                }
                if (fieldErrors.label) {
                    setError('label', { message: fieldErrors.label });
                }
            }
            setFormError(closureErrorMessage(error));
        },
    });
    const deleteMutation = useMutation({
        mutationFn: deleteClosure,
        onSuccess: async () => {
            setListError(null);
            await queryClient.invalidateQueries({
                queryKey: queryKeys.closures.list(),
            });
        },
        onError: (error) => {
            setListError(closureErrorMessage(error));
        },
    });
    function onSubmit(values) {
        setFormError(null);
        createMutation.mutate(toCreateBody(values));
    }
    function handleReopen(closure) {
        const heading = closureHeading(closure, today);
        const confirmed = window.confirm(`¿Reabrir ${heading}? WhatsApp volverá a ofrecer ese día.`);
        if (!confirmed) {
            return;
        }
        setListError(null);
        deleteMutation.mutate(closure.id);
    }
    const closures = closuresQuery.data ?? [];
    const saving = isSubmitting || createMutation.isPending;
    return (_jsxs("section", { className: "flex flex-col gap-gutter-md", children: [_jsxs("div", { children: [_jsx("h2", { className: "font-title text-title-lg text-light-on-surface", children: "D\u00EDas festivos" }), _jsx("p", { className: "font-body text-body-sm text-light-on-surface-variant", children: "Cierra una fecha sin cambiar el horario semanal. WhatsApp no ofrece ese d\u00EDa. Las citas que ya existan se quedan en la agenda." })] }), _jsxs("form", { onSubmit: (event) => {
                    void handleSubmit(onSubmit)(event);
                }, className: "grid grid-cols-1 items-end gap-gutter-md sm:grid-cols-[auto_1fr_auto]", children: [_jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-md text-light-on-surface", children: "Fecha" }), _jsx("input", { type: "date", min: today, className: cn(fieldClassName, 'font-mono'), "aria-invalid": Boolean(errors.date), ...register('date') }), errors.date ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.date.message })) : null] }), _jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-md text-light-on-surface", children: "Nota (opcional)" }), _jsx("input", { className: fieldClassName, maxLength: 80, placeholder: "Navidad", "aria-invalid": Boolean(errors.label), ...register('label') }), errors.label ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.label.message })) : null] }), _jsx("button", { type: "submit", disabled: saving, className: "inline-flex items-center justify-center rounded bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60", children: createMutation.isPending ? 'Cerrando…' : 'Cerrar día' })] }), formError ? (_jsx("p", { className: "rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container", role: "alert", children: formError })) : null, closuresQuery.isLoading ? (_jsx("p", { className: "font-body text-body-sm text-light-on-surface-variant", children: "Cargando d\u00EDas cerrados\u2026" })) : null, closuresQuery.isError ? (_jsx("p", { className: "font-body text-body-sm text-light-error", role: "alert", children: closureErrorMessage(closuresQuery.error) })) : null, listError ? (_jsx("p", { className: "rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container", role: "alert", children: listError })) : null, !closuresQuery.isLoading && !closuresQuery.isError && closures.length === 0 ? (_jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "No hay d\u00EDas cerrados." })) : null, closures.length > 0 ? (_jsx("ul", { className: "divide-y divide-light-outline-variant/50 rounded border border-light-outline-variant bg-light-surface-container-lowest", children: closures.map((closure) => (_jsxs("li", { className: "flex flex-wrap items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm", children: [_jsx("p", { className: "font-body text-body-md text-light-on-surface", children: closureHeading(closure, today) }), _jsx("button", { type: "button", disabled: deleteMutation.isPending, onClick: () => handleReopen(closure), className: "inline-flex items-center rounded border border-light-outline-variant px-gutter-sm py-gutter-xs font-label text-label-md text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container disabled:opacity-60", children: "Reabrir" })] }, closure.id))) })) : null] }));
}
