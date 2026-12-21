import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { MessagesSquare } from 'lucide-react'
import { confirmEmailChange } from '@/api/auth'
import { useAuth } from '@/features/auth/auth-context'
import { getAuthSubmitError } from '@/features/auth/auth-errors'
import { PANEL_HOME, paths } from '@/routes/paths'

type ConfirmState = 'loading' | 'success' | 'error'

export function ConfirmEmailPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')?.trim() ?? ''
  const { isAuthenticated, refreshUser } = useAuth()
  const [state, setState] = useState<ConfirmState>(token ? 'loading' : 'error')
  const [errorMessage, setErrorMessage] = useState<string>(
    token ? '' : 'El enlace no contiene un token de confirmación.',
  )

  useEffect(() => {
    if (!token) {
      return
    }

    let cancelled = false
    void (async () => {
      try {
        await confirmEmailChange(token)
        if (!cancelled) {
          setState('success')
          if (isAuthenticated) {
            void refreshUser()
          }
        }
      } catch (error) {
        if (!cancelled) {
          setState('error')
          setErrorMessage(getAuthSubmitError(error))
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [token, isAuthenticated, refreshUser])

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-light-surface p-gutter-lg font-body text-light-on-surface antialiased">
      <div className="flex w-full max-w-md flex-col gap-gutter-lg">
        <Link
          to={paths.home}
          className="flex items-center justify-center gap-gutter-sm transition-opacity duration-state-change ease-state-change hover:opacity-80"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded bg-light-primary text-light-on-primary">
            <MessagesSquare className="size-5" aria-hidden />
          </span>
          <span className="font-headline text-headline-sm text-light-on-surface">
            WP Bot Panel
          </span>
        </Link>

        <section
          aria-labelledby="confirm-email-heading"
          className="flex flex-col gap-gutter-md rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl text-center"
        >
          <h1
            id="confirm-email-heading"
            className="font-headline text-headline-md text-light-on-surface"
          >
            Confirmar correo
          </h1>

          {state === 'loading' ? (
            <p className="font-body text-body-md text-light-on-surface-variant">
              Confirmando tu correo…
            </p>
          ) : state === 'success' ? (
            <>
              <p
                className="rounded bg-success-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-success-container"
                role="status"
              >
                El correo de acceso quedó actualizado.
              </p>
              <Link
                to={isAuthenticated ? PANEL_HOME : paths.login}
                className="inline-flex w-full items-center justify-center rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90"
              >
                {isAuthenticated ? 'Ir al panel' : 'Iniciar sesión'}
              </Link>
            </>
          ) : (
            <>
              <p
                className="rounded bg-destructive/10 px-gutter-md py-gutter-sm font-body text-body-sm text-destructive"
                role="alert"
              >
                {errorMessage}
              </p>
              <Link
                to={isAuthenticated ? PANEL_HOME : paths.login}
                className="font-label text-label-md text-light-primary hover:underline"
              >
                {isAuthenticated ? 'Volver al panel' : 'Ir a iniciar sesión'}
              </Link>
            </>
          )}
        </section>
      </div>
    </main>
  )
}
