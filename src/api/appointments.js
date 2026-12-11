import { api } from '@/api/client';
export function listAppointments(date) {
    const params = new URLSearchParams({ date });
    return api(`/api/appointments?${params.toString()}`);
}
export function listAppointmentBook(query) {
    const params = new URLSearchParams({ from: query.from, to: query.to });
    if (query.staffId) {
        params.set('staffId', query.staffId);
    }
    if (query.status) {
        params.set('status', query.status);
    }
    return api(`/api/appointments/book?${params.toString()}`);
}
export function cancelAppointment(id) {
    return api(`/api/appointments/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
}
