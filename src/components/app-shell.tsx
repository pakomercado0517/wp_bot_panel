import { useState } from 'react'
import { Outlet } from 'react-router'
import { AlertTriangle, LogOut, Mail } from 'lucide-react'
import { resendVerification } from '@/api/auth'
import { ApiHealthBanner } from '@/components/api-health-banner'
import { InstallationBanner } from '@/components/installation-banner'
import { PanelNav } from '@/components/panel-nav'
import { useAuth } from '@/features/auth/use-auth'
import { BillingBanner } from '@/features/billing/billing-banner'
import { WhatsappReconnect } from '@/features/business/whatsapp-reconnect'

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) {
    return '?'
  }
  if (parts.length === 1) {
    return parts[0]!.slice(0, 2).toUpperCase()
  }
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase()
}

export function AppShell() {
  const { user, logout, status, sessionExpiringSoon } = useAuth()
  const [resendState, setResendState] = useState<'idle' | 'sending' | 'sent'>(
    'idle',
  )

  async function handleResendVerification() {
    if (!user?.email || resendState === 'sending') {
      return
    }
    setResendState('sending')
    try {
      await resendVerification(user.email)
      setResendState('sent')
    } catch {
      setResendState('idle')
    }
  }

  const displayName = user?.name ?? (status === 'loading' ? '…' : 'Usuario')
  const displayEmail = user?.email ?? ''
  const initials = user ? initialsFromName(user.name) : '…'
  const navUser = {
    displayName,
    displayEmail,
    initials,
  }

  return (
    <div className="flex h-svh overflow-hidden bg-light-surface font-body text-light-on-surface antialiased">
      <PanelNav
        variant="sidebar"
        user={navUser}
        onLogout={logout}
        className="hidden lg:flex"
      />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <ApiHealthBanner />
        <InstallationBanner />
        <BillingBanner />
        {user && user.emailVerified === false ? (
          <div
            role="status"
            className="flex shrink-0 flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant/60 bg-light-secondary-container/60 px-gutter-md py-gutter-sm text-light-on-secondary-container md:px-gutter-lg"
          >
            <div className="flex items-center gap-gutter-sm">
              <Mail className="size-4 shrink-0" aria-hidden />
              <p className="font-body text-body-sm">
                {resendState === 'sent'
                  ? `Te enviamos un nuevo correo de verificación a ${user.email}.`
                  : `Tu correo (${user.email}) aún no está verificado.`}
              </p>
            </div>
            {resendState !== 'sent' ? (
              <button
                type="button"
                disabled={resendState === 'sending'}
                onClick={() => {
                  void handleResendVerification()
                }}
                className="rounded border border-light-on-secondary-container/30 px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-state-change ease-state-change hover:bg-light-on-secondary-container/10 disabled:opacity-60"
              >
                {resendState === 'sending'
                  ? 'Enviando…'
                  : 'Reenviar verificación'}
              </button>
            ) : null}
          </div>
        ) : null}
        <WhatsappReconnect />
        {sessionExpiringSoon ? (
          <div
            role="status"
            className="flex shrink-0 flex-wrap items-center justify-between gap-gutter-sm border-b border-warning/30 bg-warning-container px-gutter-md py-gutter-sm text-on-warning-container md:px-gutter-lg"
          >
            <div className="flex items-center gap-gutter-sm">
              <AlertTriangle className="size-4 shrink-0" aria-hidden />
              <p className="font-body text-body-sm">
                Tu sesión está por expirar. Vuelve a iniciar sesión para no
                perder cambios.
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              className="rounded bg-warning px-gutter-sm py-gutter-xs font-label text-label-md text-on-warning transition-opacity duration-state-change ease-state-change hover:opacity-90"
            >
              Reiniciar sesión
            </button>
          </div>
        ) : null}

        <div className="flex shrink-0 items-center justify-between gap-gutter-sm border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-1.5 md:hidden">
          <div className="flex min-w-0 items-center gap-gutter-sm">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-light-surface-container-high font-label text-label-sm text-light-on-surface">
              {initials}
            </div>
            <span className="truncate font-title text-title-md text-light-on-surface">
              {displayName}
            </span>
          </div>
          <button
            type="button"
            onClick={logout}
            aria-label="Cerrar sesión"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low hover:text-light-on-surface"
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        </div>

        <PanelNav
          variant="bar"
          user={navUser}
          onLogout={logout}
          className="hidden md:flex lg:hidden"
        />

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <Outlet />
        </div>

        <PanelNav
          variant="tabs"
          user={navUser}
          onLogout={logout}
          className="md:hidden"
        />
      </div>
    </div>
  )
}
