import { jsx as _jsx } from "react/jsx-runtime";
import { createBrowserRouter, Navigate, useParams } from 'react-router';
import { AppShell } from '@/components/app-shell';
import { ForgotPasswordPage } from '@/features/auth/forgot-password-page';
import { LoginPage } from '@/features/auth/login-page';
import { AltaPage } from '@/features/operator/alta-page';
import { ResetPasswordPage } from '@/features/auth/reset-password-page';
import { VerifyEmailPage } from '@/features/auth/verify-email-page';
import { AgendaPage } from '@/features/agenda/agenda-page';
import { BusinessPage } from '@/features/business/business-page';
import { CatalogPage } from '@/features/catalog/catalog-page';
import { ConversationsPage } from '@/features/conversations/conversations-page';
import { HomePage } from '@/features/home/home-page';
import { NotFoundPage } from '@/features/not-found/not-found-page';
import { guestOnlyMiddleware, panelAuthMiddleware, } from '@/routes/middleware/auth';
import { PANEL_HOME, paths } from '@/routes/paths';
import { RootLayout } from '@/routes/root-layout';
function LegacyConversationRedirect() {
    const { conversationId } = useParams();
    if (!conversationId) {
        return _jsx(Navigate, { to: paths.panel.conversations, replace: true });
    }
    return _jsx(Navigate, { to: paths.panel.conversationDetail(conversationId), replace: true });
}
/**
 * Para agregar una ruta protegida del panel:
 * 1. Añade el path en `paths.panel` (`src/routes/paths.ts`).
 * 2. Declara el hijo bajo el layout `/panel` (hereda `panelAuthMiddleware`).
 */
export const router = createBrowserRouter([
    {
        element: _jsx(RootLayout, {}),
        children: [
            {
                path: paths.home,
                element: _jsx(HomePage, {}),
            },
            {
                path: paths.login,
                middleware: guestOnlyMiddleware,
                element: _jsx(LoginPage, {}),
            },
            {
                path: paths.alta,
                element: _jsx(AltaPage, {}),
            },
            {
                path: paths.register,
                element: _jsx(Navigate, { to: paths.login, replace: true }),
            },
            {
                path: paths.forgotPassword,
                middleware: guestOnlyMiddleware,
                element: _jsx(ForgotPasswordPage, {}),
            },
            {
                path: paths.resetPassword,
                element: _jsx(ResetPasswordPage, {}),
            },
            {
                path: paths.verifyEmail,
                element: _jsx(VerifyEmailPage, {}),
            },
            {
                path: paths.panel.root,
                middleware: panelAuthMiddleware,
                element: _jsx(AppShell, {}),
                children: [
                    {
                        index: true,
                        element: _jsx(Navigate, { to: PANEL_HOME, replace: true }),
                    },
                    {
                        path: 'conversations',
                        element: _jsx(ConversationsPage, {}),
                    },
                    {
                        path: 'conversations/:conversationId',
                        element: _jsx(ConversationsPage, {}),
                    },
                    {
                        path: 'business',
                        element: _jsx(BusinessPage, {}),
                    },
                    {
                        path: 'catalog',
                        element: _jsx(CatalogPage, {}),
                    },
                    {
                        path: 'agenda',
                        element: _jsx(AgendaPage, {}),
                    },
                ],
            },
            // Compatibilidad con URLs antiguas del panel (sin prefijo /panel).
            {
                path: 'conversations',
                middleware: panelAuthMiddleware,
                element: _jsx(Navigate, { to: paths.panel.conversations, replace: true }),
            },
            {
                path: 'conversations/:conversationId',
                middleware: panelAuthMiddleware,
                element: _jsx(LegacyConversationRedirect, {}),
            },
            {
                path: 'business',
                middleware: panelAuthMiddleware,
                element: _jsx(Navigate, { to: paths.panel.business, replace: true }),
            },
            {
                path: 'catalog',
                middleware: panelAuthMiddleware,
                element: _jsx(Navigate, { to: paths.panel.catalog, replace: true }),
            },
            {
                path: '*',
                element: _jsx(NotFoundPage, {}),
            },
        ],
    },
]);
