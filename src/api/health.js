import { api } from '@/api/client';
export function getHealth() {
    return api('/health', { auth: false });
}
