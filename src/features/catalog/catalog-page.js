import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { ApiRequestError } from '@/api/client';
import { createCatalogItem, deleteCatalogItem, listCatalog, updateCatalogItem, } from '@/api/catalog';
import { queryKeys } from '@/api/query-keys';
import { getValidationFieldErrors } from '@/api/types';
import { catalogFormDefaults, catalogFormSchema, } from '@/features/catalog/catalog-schema';
import { cn } from '@/lib/utils';
const fieldClassName = 'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive';
function formatPrice(item) {
    return `$${item.price} ${item.currency}`;
}
function toFormValues(item) {
    return {
        name: item.name,
        description: item.description ?? '',
        price: item.price,
        currency: item.currency,
        durationMinutes: String(item.durationMinutes),
        isAvailable: item.isAvailable,
        sortOrder: String(item.sortOrder),
    };
}
function toCreateBody(values) {
    const description = values.description.trim();
    return {
        name: values.name.trim(),
        description: description.length > 0 ? description : null,
        price: values.price,
        currency: values.currency.trim(),
        durationMinutes: values.durationMinutes,
        isAvailable: values.isAvailable,
        sortOrder: values.sortOrder,
    };
}
function catalogErrorMessage(error) {
    if (!(error instanceof ApiRequestError)) {
        return 'No se pudo completar la operación.';
    }
    switch (error.error.code) {
        case 'CATALOG_ITEM_NOT_FOUND':
            return 'El servicio ya no existe.';
        case 'CATALOG_ITEM_IN_USE':
            return 'No se puede borrar: hay citas asociadas a este servicio.';
        case 'VALIDATION_ERROR':
            return error.error.message || 'Revisa los datos del formulario.';
        default:
            return error.error.message || 'Ocurrió un error.';
    }
}
export function CatalogPage() {
    const queryClient = useQueryClient();
    const [editingId, setEditingId] = useState(null);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [formError, setFormError] = useState(null);
    const [listError, setListError] = useState(null);
    const catalogQuery = useQuery({
        queryKey: queryKeys.catalog.list(),
        queryFn: listCatalog,
    });
    const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting }, } = useForm({
        resolver: zodResolver(catalogFormSchema),
        defaultValues: catalogFormDefaults,
    });
    const invalidateList = () => queryClient.invalidateQueries({ queryKey: queryKeys.catalog.list() });
    const createMutation = useMutation({
        mutationFn: createCatalogItem,
        onSuccess: async () => {
            setFormError(null);
            setIsFormOpen(false);
            setEditingId(null);
            reset(catalogFormDefaults);
            await invalidateList();
        },
        onError: (error) => {
            applyFieldErrors(error);
            setFormError(catalogErrorMessage(error));
        },
    });
    const updateMutation = useMutation({
        mutationFn: ({ id, body, }) => updateCatalogItem(id, body),
        onSuccess: async () => {
            setFormError(null);
            setIsFormOpen(false);
            setEditingId(null);
            reset(catalogFormDefaults);
            await invalidateList();
        },
        onError: (error) => {
            applyFieldErrors(error);
            setFormError(catalogErrorMessage(error));
        },
    });
    const deleteMutation = useMutation({
        mutationFn: deleteCatalogItem,
        onSuccess: async () => {
            setListError(null);
            await invalidateList();
        },
        onError: (error) => {
            setListError(catalogErrorMessage(error));
        },
    });
    function applyFieldErrors(error) {
        if (!(error instanceof ApiRequestError))
            return;
        const fieldErrors = getValidationFieldErrors(error.error);
        for (const [field, message] of Object.entries(fieldErrors)) {
            if (field === 'name' ||
                field === 'description' ||
                field === 'price' ||
                field === 'currency' ||
                field === 'durationMinutes' ||
                field === 'isAvailable' ||
                field === 'sortOrder') {
                setError(field, { message });
            }
        }
    }
    function openCreate() {
        setEditingId(null);
        setFormError(null);
        reset(catalogFormDefaults);
        setIsFormOpen(true);
    }
    function openEdit(item) {
        setEditingId(item.id);
        setFormError(null);
        reset(toFormValues(item));
        setIsFormOpen(true);
    }
    function closeForm() {
        setIsFormOpen(false);
        setEditingId(null);
        setFormError(null);
        reset(catalogFormDefaults);
    }
    function onSubmit(values) {
        setFormError(null);
        const body = toCreateBody(values);
        if (editingId) {
            updateMutation.mutate({ id: editingId, body });
        }
        else {
            createMutation.mutate(body);
        }
    }
    function handleDelete(item) {
        const confirmed = window.confirm(`¿Eliminar «${item.name}»? Esta acción no se puede deshacer.`);
        if (!confirmed)
            return;
        deleteMutation.mutate(item.id);
    }
    const items = catalogQuery.data ?? [];
    const saving = isSubmitting || createMutation.isPending || updateMutation.isPending;
    return (_jsxs("div", { className: "flex min-h-0 flex-1 flex-col overflow-hidden", children: [_jsxs("header", { className: "flex shrink-0 items-center justify-between gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md", children: [_jsxs("div", { children: [_jsx("h1", { className: "font-headline text-headline-sm text-light-on-surface", children: "Servicios" }), _jsx("p", { className: "font-body text-body-sm text-light-on-surface-variant", children: "Cat\u00E1logo visible en WhatsApp cuando est\u00E1 disponible." })] }), _jsxs("button", { type: "button", onClick: openCreate, className: "inline-flex items-center gap-gutter-sm rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90", children: [_jsx(Plus, { className: "size-[18px]", "aria-hidden": true }), "Nuevo servicio"] })] }), _jsx("main", { className: "min-h-0 flex-1 overflow-y-auto px-gutter-lg py-gutter-lg", children: _jsxs("div", { className: "mx-auto flex max-w-4xl flex-col gap-gutter-lg", children: [listError || catalogQuery.isError ? (_jsx("p", { className: "rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container", role: "alert", children: listError ??
                                (catalogQuery.error instanceof ApiRequestError
                                    ? catalogQuery.error.error.message
                                    : 'No se pudo cargar el catálogo.') })) : null, isFormOpen ? (_jsxs("section", { className: "rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg", "aria-labelledby": "catalog-form-heading", children: [_jsx("h2", { id: "catalog-form-heading", className: "font-title text-title-lg text-light-on-surface", children: editingId ? 'Editar servicio' : 'Nuevo servicio' }), _jsxs("form", { className: "mt-gutter-md grid gap-gutter-md sm:grid-cols-2", onSubmit: (event) => {
                                        void handleSubmit(onSubmit)(event);
                                    }, children: [_jsxs("label", { className: "flex flex-col gap-gutter-xs sm:col-span-2", children: [_jsx("span", { className: "font-label text-label-md", children: "Nombre" }), _jsx("input", { className: fieldClassName, "aria-invalid": Boolean(errors.name), ...register('name') }), errors.name ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.name.message })) : null] }), _jsxs("label", { className: "flex flex-col gap-gutter-xs sm:col-span-2", children: [_jsx("span", { className: "font-label text-label-md", children: "Descripci\u00F3n" }), _jsx("textarea", { rows: 2, className: fieldClassName, ...register('description') })] }), _jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-md", children: "Precio (n\u00FAmero)" }), _jsx("input", { type: "number", step: "0.01", min: "0", inputMode: "decimal", className: fieldClassName, "aria-invalid": Boolean(errors.price), ...register('price') }), errors.price ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.price.message })) : null] }), _jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-md", children: "Moneda" }), _jsx("input", { className: fieldClassName, "aria-invalid": Boolean(errors.currency), ...register('currency') }), errors.currency ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.currency.message })) : null] }), _jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-md", children: "Duraci\u00F3n (minutos)" }), _jsx("input", { type: "number", min: "1", step: "1", className: fieldClassName, "aria-invalid": Boolean(errors.durationMinutes), ...register('durationMinutes') }), errors.durationMinutes ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.durationMinutes.message })) : null] }), _jsxs("label", { className: "flex flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-md", children: "Orden" }), _jsx("input", { type: "number", step: "1", className: fieldClassName, "aria-invalid": Boolean(errors.sortOrder), ...register('sortOrder') }), errors.sortOrder ? (_jsx("span", { className: "font-body text-body-sm text-light-error", children: errors.sortOrder.message })) : null] }), _jsxs("label", { className: "inline-flex items-center gap-gutter-sm sm:col-span-2", children: [_jsx("input", { type: "checkbox", className: "size-4 accent-light-primary", ...register('isAvailable') }), _jsx("span", { className: "font-label text-label-md text-light-on-surface", children: "Disponible en WhatsApp" })] }), formError ? (_jsx("p", { className: "sm:col-span-2 rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container", role: "alert", children: formError })) : null, _jsxs("div", { className: "flex gap-gutter-sm sm:col-span-2", children: [_jsx("button", { type: "submit", disabled: saving, className: "inline-flex items-center rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60", children: saving
                                                        ? 'Guardando…'
                                                        : editingId
                                                            ? 'Guardar cambios'
                                                            : 'Crear servicio' }), _jsx("button", { type: "button", onClick: closeForm, className: "inline-flex items-center rounded border border-light-outline-variant px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container", children: "Cancelar" })] })] })] })) : null, catalogQuery.isLoading ? (_jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "Cargando cat\u00E1logo\u2026" })) : items.length === 0 ? (_jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "A\u00FAn no hay servicios. Crea el primero." })) : (_jsx("ul", { className: "divide-y divide-light-outline-variant/50 rounded border border-light-outline-variant bg-light-surface-container-lowest", children: items.map((item) => (_jsxs("li", { className: "flex flex-wrap items-start justify-between gap-gutter-md px-gutter-md py-gutter-md", children: [_jsxs("div", { className: "min-w-0 flex-1", children: [_jsxs("div", { className: "flex flex-wrap items-center gap-gutter-sm", children: [_jsx("p", { className: "font-title text-title-md text-light-on-surface", children: item.name }), _jsx("span", { className: cn('rounded-sm px-gutter-sm py-px font-label text-label-sm', item.isAvailable
                                                            ? 'bg-success-container text-on-success-container'
                                                            : 'bg-light-surface-container text-light-on-surface-variant'), children: item.isAvailable ? 'Disponible' : 'Oculto' })] }), item.description ? (_jsx("p", { className: "mt-gutter-xs font-body text-body-sm text-light-on-surface-variant", children: item.description })) : null, _jsxs("p", { className: "mt-gutter-xs font-mono text-mono-sm text-light-outline", children: [formatPrice(item), " \u00B7 ", item.durationMinutes, " min \u00B7 orden", ' ', item.sortOrder] })] }), _jsxs("div", { className: "flex gap-gutter-sm", children: [_jsxs("button", { type: "button", onClick: () => openEdit(item), className: "inline-flex items-center gap-gutter-xs rounded border border-light-outline-variant px-gutter-sm py-gutter-xs font-label text-label-md text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container", children: [_jsx(Pencil, { className: "size-4", "aria-hidden": true }), "Editar"] }), _jsxs("button", { type: "button", disabled: deleteMutation.isPending, onClick: () => handleDelete(item), className: "inline-flex items-center gap-gutter-xs rounded border border-light-error/40 px-gutter-sm py-gutter-xs font-label text-label-md text-light-error transition-colors duration-state-change ease-state-change hover:bg-light-error-container disabled:opacity-60", children: [_jsx(Trash2, { className: "size-4", "aria-hidden": true }), "Borrar"] })] })] }, item.id))) }))] }) })] }));
}
