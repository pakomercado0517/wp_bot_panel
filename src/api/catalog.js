import { api } from '@/api/client';
export function listCatalog() {
    return api('/api/catalog');
}
export function getCatalogItem(id) {
    return api(`/api/catalog/${encodeURIComponent(id)}`);
}
export function createCatalogItem(body) {
    return api('/api/catalog', {
        method: 'POST',
        body: JSON.stringify(body),
    });
}
export function updateCatalogItem(id, body) {
    return api(`/api/catalog/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
    });
}
export function deleteCatalogItem(id) {
    return api(`/api/catalog/${encodeURIComponent(id)}`, {
        method: 'DELETE',
    });
}
