import { api } from '@/api/client';
export function listClosures() {
    return api('/api/closures');
}
export function createClosure(body) {
    return api('/api/closures', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}
export function deleteClosure(id) {
    return api(`/api/closures/${encodeURIComponent(id)}`, {
        method: 'DELETE',
    });
}
