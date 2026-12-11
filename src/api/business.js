import { api } from '@/api/client';
export function getBusiness() {
    return api('/api/business');
}
export function updateBusiness(body) {
    return api('/api/business', {
        method: 'PATCH',
        body: JSON.stringify(body),
    });
}
export function updateBotStatus(body) {
    return api('/api/business/bot', {
        method: 'PATCH',
        body: JSON.stringify(body),
    });
}
export function getBusinessWhatsapp() {
    return api('/api/business/whatsapp');
}
export function connectBusinessWhatsapp() {
    return api('/api/business/whatsapp/connection', {
        method: 'POST',
    });
}
