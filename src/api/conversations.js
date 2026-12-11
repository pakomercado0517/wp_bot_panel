import { api } from '@/api/client';
export function listConversations() {
    return api('/api/conversations');
}
export function listConversationMessages(conversationId) {
    return api(`/api/conversations/${encodeURIComponent(conversationId)}/messages`);
}
export function takeHandoff(conversationId) {
    return api(`/api/conversations/${encodeURIComponent(conversationId)}/handoff/take`, { method: 'POST' });
}
export function returnHandoff(conversationId) {
    return api(`/api/conversations/${encodeURIComponent(conversationId)}/handoff/return`, { method: 'POST' });
}
