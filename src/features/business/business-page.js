import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ApiRequestError } from '@/api/client';
import { getBusiness, updateBusiness } from '@/api/business';
import { queryKeys } from '@/api/query-keys';
import { getValidationFieldErrors } from '@/api/types';
import { ClosuresSection } from '@/features/business/closures-section';
import { businessFormSchema, defaultHoursForm, WEEKDAY_LABELS, } from '@/features/business/business-schema';
import { cn } from '@/lib/utils';
const fieldClassName = 'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive';
function toFormValues(data) {
    const hours = defaultHoursForm().map((day) => {
        const match = data.hours.find((h) => h.weekday === day.weekday);
        if (!match) {
            return day;
        }
        const hasBreak = match.breakStartsAt !== null && match.breakEndsAt !== null;
        return {
            weekday: day.weekday,
            enabled: true,
            opensAt: match.opensAt,
            closesAt: match.closesAt,
            breakEnabled: hasBreak,
            breakStartsAt: match.breakStartsAt ?? day.breakStartsAt,
            breakEndsAt: match.breakEndsAt ?? day.breakEndsAt,
        };
    });
    return {
        timezone: data.timezone,
        welcomeMessage: data.welcomeMessage ?? '',
        address: data.address ?? '',
        mapsUrl: data.mapsUrl ?? '',
        paymentMethods: data.paymentMethods ?? '',
        cleanupMinutes: data.cleanupMinutes ?? 0,
        hours,
    };
}
function toUpdateBody(values, current) {
    const body = {
        cleanupMinutes: values.cleanupMinutes,
        hours: values.hours.filter((h) => h.enabled).map((hour) => {
            const row = {
                weekday: hour.weekday,
                opensAt: hour.opensAt,
                closesAt: hour.closesAt,
            };
            if (hour.breakEnabled) {
                row.breakStartsAt = hour.breakStartsAt;
                row.breakEndsAt = hour.breakEndsAt;
            }
            return row;
        }),
    };
    const trimmedTimezone = values.timezone.trim();
    if (trimmedTimezone.length > 0 && trimmedTimezone !== current?.timezone) {
        body.timezone = trimmedTimezone;
    }
    const textFields = [
        'welcomeMessage',
        'address',
        'mapsUrl',
        'paymentMethods',
    ];
    for (const field of textFields) {
        const trimmed = values[field].trim();
        if (trimmed.length > 0) {
            body[field] = trimmed;
        }
        else if (current?.[field]?.trim()) {
            body[field] = '';
        }
    }
    return body;
}
function submitErrorMessage(error) {
    if (!(error instanceof ApiRequestError)) {
        return 'No se pudo guardar. Intenta de nuevo.';
    }
    switch (error.error.code) {
        case 'VALIDATION_ERROR':
            return error.error.message || 'Revisa los datos del formulario.';
        case 'BUSINESS_NOT_FOUND':
            return 'No se encontró el negocio.';
        default:
            return error.error.message || 'Ocurrió un error al guardar.';
    }
}
export function BusinessPage() {
    const queryClient = useQueryClient();
    const [submitError, setSubmitError] = useState(null);
    const [saveHint, setSaveHint] = useState(false);
    const businessQuery = useQuery({
        queryKey: queryKeys.business.detail(),
        queryFn: getBusiness,
    });
    const { register, control, handleSubmit, reset, setError, formState: { errors, isDirty, isSubmitting }, } = useForm({
        resolver: zodResolver(businessFormSchema),
        defaultValues: {
            timezone: '',
            welcomeMessage: '',
            address: '',
            mapsUrl: '',
            paymentMethods: '',
            cleanupMinutes: 0,
            hours: defaultHoursForm(),
        },
    });
    const { fields } = useFieldArray({ control, name: 'hours' });
    const hoursWatch = useWatch({ control, name: 'hours' });
    useEffect(() => {
        if (businessQuery.data) {
            reset(toFormValues(businessQuery.data));
        }
    }, [businessQuery.data, reset]);
    const saveMutation = useMutation({
        mutationFn: (values) => updateBusiness(toUpdateBody(values, businessQuery.data)),
        onSuccess: (data) => {
            setSubmitError(null);
            queryClient.setQueryData(queryKeys.business.detail(), data);
            reset(toFormValues(data));
            setSaveHint(true);
            window.setTimeout(() => setSaveHint(false), 2000);
        },
        onError: (error) => {
            let hoursFieldError = null;
            if (error instanceof ApiRequestError) {
                const fieldErrors = getValidationFieldErrors(error.error);
                for (const [field, message] of Object.entries(fieldErrors)) {
                    if (field === 'timezone' ||
                        field === 'welcomeMessage' ||
                        field === 'address' ||
                        field === 'mapsUrl' ||
                        field === 'paymentMethods' ||
                        field === 'cleanupMinutes') {
                        setError(field, { message });
                    }
                    else if (field === 'hours') {
                        hoursFieldError = message;
                    }
                }
            }
            setSubmitError(hoursFieldError ?? submitErrorMessage(error));
        },
    });
    function onSubmit(values) {
        setSubmitError(null);
        saveMutation.mutate(values);
    }
    if (businessQuery.isLoading) {
        return (_jsx("main", { className: "flex min-h-0 flex-1 items-center justify-center overflow-hidden px-gutter-lg py-gutter-xl", children: _jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "Cargando negocio\u2026" }) }));
    }
    if (businessQuery.isError || !businessQuery.data) {
        return (_jsx("main", { className: "flex min-h-0 flex-1 items-center justify-center overflow-hidden px-gutter-lg py-gutter-xl", children: _jsx("p", { className: "font-body text-body-md text-light-error", children: businessQuery.error instanceof ApiRequestError
                    ? businessQuery.error.error.message
                    : 'No se pudo cargar el negocio.' }) }));
    }
    const business = businessQuery.data;
    return (_jsxs("div", { className: "flex min-h-0 flex-1 flex-col overflow-hidden", children: [_jsxs("header", { className: "shrink-0 border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md", children: [_jsx("h1", { className: "font-headline text-headline-sm text-light-on-surface", children: "Negocio" }), _jsxs("p", { className: "font-body text-body-sm text-light-on-surface-variant", children: [business.name, " \u00B7 ", business.timezone] })] }), _jsx("main", { className: "min-h-0 flex-1 overflow-y-auto px-gutter-lg py-gutter-lg", children: _jsxs("div", { className: "mx-auto flex max-w-3xl flex-col gap-gutter-lg", children: [_jsxs("form", { onSubmit: (event) => {
                                void handleSubmit(onSubmit)(event);
                            }, className: "flex flex-col gap-gutter-lg", children: [_jsxs("section", { className: "flex flex-col gap-gutter-md", children: [_jsx("h2", { className: "font-title text-title-lg text-light-on-surface", children: "Datos generales" }), _jsxs("dl", { className: "grid gap-gutter-sm font-body text-body-sm text-light-on-surface-variant sm:grid-cols-2", children: [_jsxs("div", { children: [_jsx("dt", { className: "font-label text-label-sm", children: "Instancia Evolution" }), _jsx("dd", { className: "font-mono text-mono-sm text-light-on-surface", children: business.evolutionInstanceName })] }), _jsxs("div", { children: [_jsx("dt", { className: "font-label text-label-sm", children: "Timeout de handoff" }), _jsxs("dd", { className: "text-light-on-surface", children: [business.handoffTimeoutMinutes, " min"] })] }), _jsxs("div", { children: [_jsx("dt", { className: "font-label text-label-sm", children: "Bot" }), _jsx("dd", { className: "text-light-on-surface", children: business.isBotActive ? 'Activo' : 'Apagado' })] })] }), _jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-md text-light-on-surface", children: "Zona horaria (IANA)" }), _jsx("input", { className: cn(fieldClassName, 'font-mono'), placeholder: "America/Mexico_City", "aria-invalid": Boolean(errors.timezone), ...register('timezone') }), errors.timezone ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.timezone.message })) : null] })] }), _jsxs("section", { className: "flex flex-col gap-gutter-md", children: [_jsx("h2", { className: "font-title text-title-lg text-light-on-surface", children: "Textos al cliente" }), _jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-md text-light-on-surface", children: "Mensaje de bienvenida" }), _jsx("textarea", { rows: 3, className: fieldClassName, "aria-invalid": Boolean(errors.welcomeMessage), ...register('welcomeMessage') }), errors.welcomeMessage ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.welcomeMessage.message })) : null] }), _jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-md text-light-on-surface", children: "Direcci\u00F3n" }), _jsx("input", { className: fieldClassName, "aria-invalid": Boolean(errors.address), ...register('address') }), errors.address ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.address.message })) : null] }), _jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-md text-light-on-surface", children: "URL de Maps" }), _jsx("input", { type: "url", className: fieldClassName, "aria-invalid": Boolean(errors.mapsUrl), ...register('mapsUrl') }), errors.mapsUrl ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.mapsUrl.message })) : null] }), _jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-md text-light-on-surface", children: "M\u00E9todos de pago" }), _jsx("textarea", { rows: 2, className: fieldClassName, "aria-invalid": Boolean(errors.paymentMethods), ...register('paymentMethods') }), errors.paymentMethods ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.paymentMethods.message })) : null] })] }), _jsxs("section", { className: "flex flex-col gap-gutter-md", children: [_jsxs("div", { children: [_jsx("h2", { className: "font-title text-title-lg text-light-on-surface", children: "Horarios" }), _jsx("p", { className: "font-body text-body-sm text-light-on-surface-variant", children: "Al guardar se reemplaza el horario completo. Desmarca un d\u00EDa para cerrarlo. La hora de comida es del negocio: WhatsApp no ofrece citas en ese tramo." })] }), _jsxs("label", { className: "flex max-w-xs flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-md text-light-on-surface", children: "Margen entre citas (minutos)" }), _jsx("input", { type: "number", min: 0, max: 120, step: 1, inputMode: "numeric", className: cn(fieldClassName, 'font-mono'), "aria-invalid": Boolean(errors.cleanupMinutes), ...register('cleanupMinutes', { valueAsNumber: true }) }), _jsx("span", { className: "font-body text-body-sm text-light-on-surface-variant", children: "El mismo n\u00FAmero aplica a todos los servicios. 0 no agrega tiempo. El men\u00FA de WhatsApp sigue mostrando solo la duraci\u00F3n del servicio." }), errors.cleanupMinutes ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.cleanupMinutes.message })) : null] }), _jsx("ul", { className: "flex flex-col gap-gutter-sm", children: fields.map((field, index) => {
                                                const label = WEEKDAY_LABELS.find((d) => d.weekday === field.weekday)
                                                    ?.label ?? `Día ${field.weekday}`;
                                                const day = hoursWatch?.[index];
                                                const dayEnabled = day?.enabled ?? false;
                                                const breakEnabled = day?.breakEnabled ?? false;
                                                return (_jsxs("li", { className: "flex flex-col gap-gutter-sm rounded border border-light-outline-variant/70 bg-light-surface-container-lowest px-gutter-md py-gutter-sm", children: [_jsxs("div", { className: "grid grid-cols-[auto_1fr] items-center gap-gutter-md sm:grid-cols-[140px_1fr_1fr]", children: [_jsxs("label", { className: "inline-flex items-center gap-gutter-sm", children: [_jsx("input", { type: "checkbox", className: "size-4 accent-light-primary", ...register(`hours.${index}.enabled`) }), _jsx("span", { className: "font-label text-label-md text-light-on-surface", children: label })] }), _jsx("input", { type: "hidden", ...register(`hours.${index}.weekday`, {
                                                                        valueAsNumber: true,
                                                                    }) }), _jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-sm text-light-on-surface-variant", children: "Abre" }), _jsx("input", { className: cn(fieldClassName, 'font-mono'), "aria-invalid": Boolean(errors.hours?.[index]?.opensAt), ...register(`hours.${index}.opensAt`) }), errors.hours?.[index]?.opensAt ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.hours[index].opensAt.message })) : null] }), _jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-sm text-light-on-surface-variant", children: "Cierra" }), _jsx("input", { className: cn(fieldClassName, 'font-mono'), "aria-invalid": Boolean(errors.hours?.[index]?.closesAt), ...register(`hours.${index}.closesAt`) }), errors.hours?.[index]?.closesAt ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.hours[index].closesAt.message })) : null] })] }), dayEnabled ? (_jsxs("div", { className: "flex flex-col gap-gutter-sm border-t border-light-outline-variant/50 pt-gutter-sm sm:pl-[calc(140px+var(--spacing-gutter-md))]", children: [_jsxs("label", { className: "inline-flex items-center gap-gutter-sm", children: [_jsx("input", { type: "checkbox", className: "size-4 accent-light-primary", ...register(`hours.${index}.breakEnabled`) }), _jsx("span", { className: "font-label text-label-md text-light-on-surface", children: "Hora de comida" })] }), breakEnabled ? (_jsxs("div", { className: "grid grid-cols-1 gap-gutter-md sm:grid-cols-2", children: [_jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-sm text-light-on-surface-variant", children: "Empieza" }), _jsx("input", { className: cn(fieldClassName, 'font-mono'), "aria-invalid": Boolean(errors.hours?.[index]?.breakStartsAt), ...register(`hours.${index}.breakStartsAt`) }), errors.hours?.[index]?.breakStartsAt ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.hours[index].breakStartsAt.message })) : null] }), _jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-sm text-light-on-surface-variant", children: "Termina" }), _jsx("input", { className: cn(fieldClassName, 'font-mono'), "aria-invalid": Boolean(errors.hours?.[index]?.breakEndsAt), ...register(`hours.${index}.breakEndsAt`) }), errors.hours?.[index]?.breakEndsAt ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.hours[index].breakEndsAt.message })) : null] })] })) : null] })) : null] }, field.id));
                                            }) })] }), submitError ? (_jsx("p", { className: "rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container", role: "alert", children: submitError })) : null, saveHint ? (_jsx("p", { className: "rounded border border-success/30 bg-success-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-success-container", role: "status", children: "Cambios guardados." })) : null, _jsx("div", { className: "flex items-center gap-gutter-md", children: _jsx("button", { type: "submit", disabled: isSubmitting || saveMutation.isPending || !isDirty, className: "inline-flex items-center rounded bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60", children: saveMutation.isPending ? 'Guardando…' : 'Guardar cambios' }) })] }), _jsx(ClosuresSection, { timezone: business.timezone })] }) })] }));
}
