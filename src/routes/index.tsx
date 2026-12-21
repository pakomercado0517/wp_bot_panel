import { createBrowserRouter, Navigate, useParams } from 'react-router'
import { AppShell } from '@/components/app-shell'
import { ForgotPasswordPage } from '@/features/auth/forgot-password-page'
import { LoginPage } from '@/features/auth/login-page'
import { AltaPage } from '@/features/operator/alta-page'
import { ResetPasswordPage } from '@/features/auth/reset-password-page'
import { ConfirmEmailPage } from '@/features/auth/confirm-email-page'
import { VerifyEmailPage } from '@/features/auth/verify-email-page'
import { AgendaPage } from '@/features/agenda/agenda-page'
import { BusinessPage } from '@/features/business/business-page'
import { CatalogPage } from '@/features/catalog/catalog-page'
import { ConversationsPage } from '@/features/conversations/conversations-page'
import { HomePage } from '@/features/home/home-page'
import { NotFoundPage } from '@/features/not-found/not-found-page'
import {
  guestOnlyMiddleware,
  panelAuthMiddleware,
} from '@/routes/middleware/auth'
import { PANEL_HOME, paths } from '@/routes/paths'
import { RootLayout } from '@/routes/root-layout'

function LegacyConversationRedirect() {
  const { conversationId } = useParams<{ conversationId: string }>()
  if (!conversationId) {
    return <Navigate to={paths.panel.conversations} replace />
  }
  return <Navigate to={paths.panel.conversationDetail(conversationId)} replace />
}

/**
 * Para agregar una ruta protegida del panel:
 * 1. Añade el path en `paths.panel` (`src/routes/paths.ts`).
 * 2. Declara el hijo bajo el layout `/panel` (hereda `panelAuthMiddleware`).
 */
export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      {
        path: paths.home,
        element: <HomePage />,
      },
      {
        path: paths.login,
        middleware: guestOnlyMiddleware,
        element: <LoginPage />,
      },
      {
        path: paths.alta,
        element: <AltaPage />,
      },
      {
        path: paths.register,
        element: <Navigate to={paths.login} replace />,
      },
      {
        path: paths.forgotPassword,
        middleware: guestOnlyMiddleware,
        element: <ForgotPasswordPage />,
      },
      {
        path: paths.resetPassword,
        element: <ResetPasswordPage />,
      },
      {
        path: paths.verifyEmail,
        element: <VerifyEmailPage />,
      },
      {
        path: paths.confirmEmail,
        element: <ConfirmEmailPage />,
      },
      {
        path: paths.panel.root,
        middleware: panelAuthMiddleware,
        element: <AppShell />,
        children: [
          {
            index: true,
            element: <Navigate to={PANEL_HOME} replace />,
          },
          {
            path: 'conversations',
            element: <ConversationsPage />,
          },
          {
            path: 'conversations/:conversationId',
            element: <ConversationsPage />,
          },
          {
            path: 'business',
            element: <BusinessPage />,
          },
          {
            path: 'catalog',
            element: <CatalogPage />,
          },
          {
            path: 'agenda',
            element: <AgendaPage />,
          },
        ],
      },
      // Compatibilidad con URLs antiguas del panel (sin prefijo /panel).
      {
        path: 'conversations',
        middleware: panelAuthMiddleware,
        element: <Navigate to={paths.panel.conversations} replace />,
      },
      {
        path: 'conversations/:conversationId',
        middleware: panelAuthMiddleware,
        element: <LegacyConversationRedirect />,
      },
      {
        path: 'business',
        middleware: panelAuthMiddleware,
        element: <Navigate to={paths.panel.business} replace />,
      },
      {
        path: 'catalog',
        middleware: panelAuthMiddleware,
        element: <Navigate to={paths.panel.catalog} replace />,
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
])
