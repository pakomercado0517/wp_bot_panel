import { createBrowserRouter, Navigate } from 'react-router'
import { AppShell } from '@/components/app-shell'
import { OperatorLayout } from '@/features/operator/operator-layout'
import {
  guestOnlyMiddleware,
  panelAuthMiddleware,
} from '@/routes/middleware/auth'
import { LegacyConversationRedirect } from '@/routes/legacy-conversation-redirect'
import { PANEL_HOME, paths } from '@/routes/paths'
import { RouteFallback } from '@/routes/route-fallback'
import { RootLayout } from '@/routes/root-layout'

async function loadConversationsPage() {
  const { ConversationsPage } = await import(
    '@/features/conversations/conversations-page'
  )
  return { Component: ConversationsPage }
}

/**
 * Para agregar una ruta protegida del panel:
 * 1. Añade el path en `paths.panel` (`src/routes/paths.ts`).
 * 2. Declara el hijo bajo el layout `/panel` (hereda `panelAuthMiddleware`).
 * 3. Carga la página con `lazy`, no con un import estático.
 */
export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    HydrateFallback: RouteFallback,
    children: [
      {
        path: paths.home,
        lazy: async () => {
          const { HomePage } = await import('@/features/home/home-page')
          return { Component: HomePage }
        },
      },
      {
        path: paths.login,
        middleware: guestOnlyMiddleware,
        lazy: async () => {
          const { LoginPage } = await import('@/features/auth/login-page')
          return { Component: LoginPage }
        },
      },
      {
        path: paths.alta,
        lazy: async () => {
          const { AltaPage } = await import('@/features/alta/alta-page')
          return { Component: AltaPage }
        },
      },
      {
        path: paths.operator,
        element: <OperatorLayout />,
        children: [
          {
            index: true,
            lazy: async () => {
              const { OperatorBusinessesPage } = await import(
                '@/features/operator/businesses-page'
              )
              return { Component: OperatorBusinessesPage }
            },
          },
          {
            path: 'negocios/:businessId',
            lazy: async () => {
              const { OperatorBusinessDetailPage } = await import(
                '@/features/operator/business-detail-page'
              )
              return { Component: OperatorBusinessDetailPage }
            },
          },
        ],
      },
      {
        path: paths.register,
        element: <Navigate to={paths.login} replace />,
      },
      {
        path: paths.forgotPassword,
        middleware: guestOnlyMiddleware,
        lazy: async () => {
          const { ForgotPasswordPage } = await import(
            '@/features/auth/forgot-password-page'
          )
          return { Component: ForgotPasswordPage }
        },
      },
      {
        path: paths.resetPassword,
        lazy: async () => {
          const { ResetPasswordPage } = await import(
            '@/features/auth/reset-password-page'
          )
          return { Component: ResetPasswordPage }
        },
      },
      {
        path: paths.verifyEmail,
        lazy: async () => {
          const { VerifyEmailPage } = await import(
            '@/features/auth/verify-email-page'
          )
          return { Component: VerifyEmailPage }
        },
      },
      {
        path: paths.confirmEmail,
        lazy: async () => {
          const { ConfirmEmailPage } = await import(
            '@/features/auth/confirm-email-page'
          )
          return { Component: ConfirmEmailPage }
        },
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
            lazy: loadConversationsPage,
          },
          {
            path: 'conversations/:conversationId',
            lazy: loadConversationsPage,
          },
          {
            path: 'business',
            lazy: async () => {
              const { BusinessPage } = await import(
                '@/features/business/business-page'
              )
              return { Component: BusinessPage }
            },
          },
          {
            path: 'catalog',
            lazy: async () => {
              const { CatalogPage } = await import(
                '@/features/catalog/catalog-page'
              )
              return { Component: CatalogPage }
            },
          },
          {
            path: 'agenda',
            lazy: async () => {
              const { AgendaPage } = await import(
                '@/features/agenda/agenda-page'
              )
              return { Component: AgendaPage }
            },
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
        lazy: async () => {
          const { NotFoundPage } = await import(
            '@/features/not-found/not-found-page'
          )
          return { Component: NotFoundPage }
        },
      },
    ],
  },
])
