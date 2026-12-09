import { api } from '@/api/client'
import type {
  ConversationHandoffResult,
  ConversationListItem,
  ConversationMessageItem,
} from '@/api/types'

export function listConversations(): Promise<ConversationListItem[]> {
  return api<ConversationListItem[]>('/api/conversations')
}

export function listConversationMessages(
  conversationId: string,
): Promise<ConversationMessageItem[]> {
  return api<ConversationMessageItem[]>(
    `/api/conversations/${encodeURIComponent(conversationId)}/messages`,
  )
}

export function takeHandoff(
  conversationId: string,
): Promise<ConversationHandoffResult> {
  return api<ConversationHandoffResult>(
    `/api/conversations/${encodeURIComponent(conversationId)}/handoff/take`,
    { method: 'POST' },
  )
}

export function returnHandoff(
  conversationId: string,
): Promise<ConversationHandoffResult> {
  return api<ConversationHandoffResult>(
    `/api/conversations/${encodeURIComponent(conversationId)}/handoff/return`,
    { method: 'POST' },
  )
}
