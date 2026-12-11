import { api } from '@/api/client';
export function listStaff() {
    return api('/api/staff');
}
export function createStaff(body) {
    return api('/api/staff', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}
export function updateStaff(id, body) {
    return api(`/api/staff/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
    });
}
export function deleteStaff(id) {
    return api(`/api/staff/${encodeURIComponent(id)}`, {
        method: 'DELETE',
    });
}
