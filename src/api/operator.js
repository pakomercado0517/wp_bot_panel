import { api } from '@/api/client';
export function connectOperatorWhatsapp(businessId, operatorKey) {
    return api('/api/operator/whatsapp/connection', {
        method: 'POST',
        body: JSON.stringify({ businessId }),
        auth: false,
        headers: {
            'X-Operator-Key': operatorKey,
        },
    });
}
