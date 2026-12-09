import { Link } from 'react-router'
import { MessagesSquare } from 'lucide-react'
import { useAuth } from '@/features/auth/auth-context'
import { PANEL_HOME, paths } from '@/routes/paths'

export function NotFoundPage() {
  const { isAuthenticated } = useAuth()

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-light-surface px-page-margin py-gutter-xl font-body text-light-on-surface antialiased">
      <div className="flex w-full max-w-md flex-col items-center gap-gutter-lg rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl text-center">
        <span className="flex size-11 items-center justify-center rounded bg-light-primary-container text-light-on-primary-container">
          <MessagesSquare className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-gutter-xs">
          <p className="font-mono text-mono-sm text-light-outline">404</p>
          <h1 className="font-headline text-headline-md text-light-on-surface">
            Página no encontrada
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            La ruta que buscas no existe o ya no está disponible.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-gutter-sm">
          {isAuthenticated ? (
            <Link
              to={PANEL_HOME}
              className="rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90"
            >
              Ir al panel
            </Link>
          ) : (
            <Link
              to={paths.login}
              className="rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90"
            >
              Iniciar sesión
            </Link>
          )}
          <Link
            to={paths.home}
            className="rounded border border-light-outline-variant px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container"
          >
            Inicio
          </Link>
        </div>
      </div>
    </main>
  )
}
