import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { listAppointmentBook } from '@/api/appointments';
import { ApiRequestError } from '@/api/client';
import { queryKeys } from '@/api/query-keys';
import { formatAppointmentWhen, formatClock, formatDayHeading, groupByWallDate, isBookRangeAllowed, MAX_BOOK_RANGE_DAYS, recentBookRange, todayInTimeZone, upcomingBookRange, wallDateKey, } from '@/features/agenda/appointment-time';
import { appointmentCustomerLabel, appointmentStatusLabel, cancelAppointmentMessage, } from '@/features/agenda/appointment-labels';
import { cancelErrorMessage, useCancelAppointment, } from '@/features/agenda/use-cancel-appointment';
import { cn } from '@/lib/utils';
const POLL_MS = 30_000;
const fieldClassName = 'rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change focus:border-light-primary focus:ring-1 focus:ring-light-primary';
function isStatusFilter(value) {
    return (value === '' ||
        value === 'PENDING' ||
        value === 'CONFIRMED' ||
        value === 'CANCELLED');
}
const STATUS_OPTIONS = [
    { value: '', label: 'Todos' },
    { value: 'PENDING', label: 'Pendiente' },
    { value: 'CONFIRMED', label: 'Confirmada' },
    { value: 'CANCELLED', label: 'Cancelada' },
];
function isRateLimitedError(error) {
    return (error instanceof ApiRequestError &&
        (error.status === 429 || error.error.code === 'RATE_LIMITED'));
}
function bookErrorMessage(error) {
    if (!(error instanceof ApiRequestError)) {
        return 'No se pudieron cargar las reservaciones. Pulsa Actualizar para reintentar.';
    }
    if (error.error.code === 'VALIDATION_ERROR') {
        return 'El rango no es válido.';
    }
    if (error.error.code === 'STAFF_NOT_FOUND') {
        return 'Esa persona ya no está. Se quitó el filtro.';
    }
    if (error.error.code === 'RATE_LIMITED') {
        return error.error.message || 'Demasiadas consultas. Espera un momento.';
    }
    if (error.status >= 500) {
        return 'No se pudieron cargar las reservaciones. Pulsa Actualizar para reintentar.';
    }
    return 'No se pudieron cargar las reservaciones. Pulsa Actualizar para reintentar.';
}
function citaPhrase(count) {
    return count === 1 ? '1 cita' : `${count} citas`;
}
export function BookView({ timeZone, timeZoneReady, staff }) {
    const queryClient = useQueryClient();
    const [rangeMode, setRangeMode] = useState('upcoming');
    const [staffId, setStaffId] = useState('');
    const [status, setStatus] = useState('');
    const [staffNotice, setStaffNotice] = useState(null);
    const cancelMutation = useCancelAppointment();
    const today = timeZoneReady ? todayInTimeZone(timeZone) : '';
    const range = timeZoneReady
        ? rangeMode === 'recent'
            ? recentBookRange(timeZone)
            : upcomingBookRange(timeZone)
        : null;
    const rangeAllowed = range
        ? isBookRangeAllowed(range.from, range.to)
        : false;
    const bookQuery = useQuery({
        queryKey: queryKeys.appointments.book(range?.from ?? '', range?.to ?? '', staffId, status),
        queryFn: () => listAppointmentBook({
            from: range?.from ?? '',
            to: range?.to ?? '',
            staffId: staffId || undefined,
            status: status || undefined,
        }),
        enabled: timeZoneReady && rangeAllowed && range !== null,
        refetchInterval: (query) => isRateLimitedError(query.state.error) ? false : POLL_MS,
    });
    const staffMissing = bookQuery.error instanceof ApiRequestError &&
        bookQuery.error.error.code === 'STAFF_NOT_FOUND' &&
        staffId !== '';
    if (staffMissing) {
        setStaffId('');
        setStaffNotice('Esa persona ya no está. Se quitó el filtro.');
        void queryClient.invalidateQueries({ queryKey: queryKeys.staff.list() });
    }
    function handleCancel(item) {
        const customer = appointmentCustomerLabel(item.customer);
        const when = formatAppointmentWhen(item.startsAt, timeZone);
        const confirmed = window.confirm(cancelAppointmentMessage(customer, when));
        if (!confirmed) {
            return;
        }
        cancelMutation.mutate(item.id);
    }
    const appointments = bookQuery.data?.appointments ?? [];
    const groups = groupByWallDate(appointments, timeZone);
    const todayCount = appointments.filter((item) => wallDateKey(item.startsAt, timeZone) === today).length;
    return (_jsxs("div", { className: "flex flex-col gap-gutter-md", children: [_jsxs("div", { className: "flex flex-wrap items-end justify-between gap-gutter-md", children: [_jsx("h2", { id: "book-heading", className: "font-title text-title-lg text-light-on-surface", children: rangeMode === 'recent' ? 'Citas recientes' : 'Próximas citas' }), _jsxs("div", { className: "flex flex-wrap gap-gutter-xs", role: "tablist", "aria-label": "Rango del libro", children: [_jsx(RangeButton, { selected: rangeMode === 'upcoming', onClick: () => {
                                    setStaffNotice(null);
                                    setRangeMode('upcoming');
                                }, label: "Pr\u00F3ximas" }), _jsx(RangeButton, { selected: rangeMode === 'recent', onClick: () => {
                                    setStaffNotice(null);
                                    setRangeMode('recent');
                                }, label: "Recientes" })] })] }), _jsxs("div", { className: "flex flex-wrap gap-gutter-md", children: [_jsxs("label", { className: "flex min-w-48 flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-md", children: "Persona" }), _jsxs("select", { className: fieldClassName, value: staffId, onChange: (event) => {
                                    setStaffNotice(null);
                                    setStaffId(event.target.value);
                                }, children: [_jsx("option", { value: "", children: "Todas" }), staff.map((person) => (_jsx("option", { value: person.id, children: person.isActive ? person.name : `${person.name} (inactivo)` }, person.id)))] })] }), _jsxs("label", { className: "flex min-w-40 flex-col gap-gutter-xs", children: [_jsx("span", { className: "font-label text-label-md", children: "Estado" }), _jsx("select", { className: fieldClassName, value: status, onChange: (event) => {
                                    const value = event.target.value;
                                    if (isStatusFilter(value)) {
                                        setStaffNotice(null);
                                        setStatus(value);
                                    }
                                }, children: STATUS_OPTIONS.map((option) => (_jsx("option", { value: option.value, children: option.label }, option.value || 'all'))) })] })] }), staffNotice ? (_jsx("p", { className: "rounded border border-light-outline-variant bg-light-surface-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface", role: "status", children: staffNotice })) : null, cancelMutation.isError ? (_jsx("p", { className: "rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container", role: "alert", children: cancelErrorMessage(cancelMutation.error) })) : null, !timeZoneReady ? (_jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "Cargando reservaciones\u2026" })) : !rangeAllowed ? (_jsxs("p", { className: "rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container", role: "alert", children: ["El m\u00E1ximo es ", MAX_BOOK_RANGE_DAYS, " d\u00EDas."] })) : bookQuery.isError ? (_jsx("p", { className: "rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container", role: "alert", children: bookErrorMessage(bookQuery.error) })) : bookQuery.isLoading ? (_jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "Cargando reservaciones\u2026" })) : appointments.length === 0 ? (_jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "No hay reservaciones en este rango." })) : (_jsxs("div", { className: "flex flex-col gap-gutter-lg", children: [_jsxs("p", { className: "font-body text-body-sm text-light-on-surface-variant", children: [citaPhrase(appointments.length), " en el rango \u00B7 ", citaPhrase(todayCount), ' ', "hoy"] }), groups.map((group) => (_jsxs("section", { className: "flex flex-col gap-gutter-sm", children: [_jsx("h3", { className: "font-title text-title-md text-light-on-surface", children: group.date ? formatDayHeading(group.date, today) : 'Sin fecha' }), _jsx("ul", { className: "flex flex-col gap-gutter-sm", children: group.items.map((item) => (_jsx(BookRow, { item: item, timeZone: timeZone, cancelling: cancelMutation.isPending, onCancel: handleCancel }, item.id))) })] }, group.date || 'sin-fecha')))] }))] }));
}
function RangeButton({ selected, onClick, label, }) {
    return (_jsx("button", { type: "button", role: "tab", "aria-selected": selected, onClick: onClick, className: cn('rounded px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-state-change ease-state-change', selected
            ? 'bg-light-primary text-light-on-primary'
            : 'bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high'), children: label }));
}
function BookRow({ item, timeZone, cancelling, onCancel, }) {
    const cancelled = item.status === 'CANCELLED';
    return (_jsxs("li", { className: cn('flex flex-wrap items-start justify-between gap-gutter-md rounded border border-light-outline-variant/70 bg-light-surface-container-lowest px-gutter-md py-gutter-sm', cancelled && 'bg-light-surface-container'), children: [_jsxs("div", { className: cn('min-w-0', cancelled && 'text-light-outline line-through'), children: [_jsxs("p", { className: "font-label text-label-md text-light-on-surface", children: [formatClock(item.startsAt, timeZone), ' – ', formatClock(item.endsAt, timeZone)] }), _jsx("p", { className: "font-body text-body-md text-light-on-surface", children: appointmentCustomerLabel(item.customer) }), _jsx("p", { className: "font-mono text-mono-sm text-light-outline", children: item.customer.phoneNumber }), _jsxs("p", { className: "font-body text-body-sm text-light-on-surface-variant", children: [item.service.name, " \u00B7 ", item.staff.name] }), _jsx("p", { className: "font-label text-label-sm text-light-outline", children: appointmentStatusLabel(item.status) })] }), cancelled ? null : (_jsx("button", { type: "button", disabled: cancelling, onClick: () => onCancel(item), className: "inline-flex items-center rounded border border-light-error/40 px-gutter-sm py-gutter-xs font-label text-label-md text-light-error transition-colors duration-state-change ease-state-change hover:bg-light-error-container disabled:opacity-60", children: "Cancelar cita" }))] }));
}
