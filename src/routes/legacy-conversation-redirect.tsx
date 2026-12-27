import { Navigate, useParams } from 'react-router'
import { paths } from '@/routes/paths'

export function LegacyConversationRedirect() {
  const { conversationId } = useParams<{ conversationId: string }>()
  if (!conversationId) {
    return <Navigate to={paths.panel.conversations} replace />
  }
  return <Navigate to={paths.panel.conversationDetail(conversationId)} replace />
}
