import {
  useCallback,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { Link } from 'react-router'
import { ApiHealthBanner } from '@/components/api-health-banner'
import { BrandLogo } from '@/components/brand-logo'
import { OperatorKeyContext } from '@/features/operator/operator-key-context'
import { paths } from '@/routes/paths'

const fieldClassName =
  'w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-md font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20'

export function OperatorGate({ children }: { children: ReactNode }) {
  const [operatorKey, setOperatorKey] = useState<string | null>(null)
  const [keyDraft, setKeyDraft] = useState('')
  const [keyError, setKeyError] = useState<string | null>(null)

  const rejectOperatorKey = useCallback(() => {
    setOperatorKey(null)
    setKeyDraft('')
    setKeyError('La clave no coincide. Escríbela de nuevo.')
  }, [])

  const value = useMemo(
    () =>
      operatorKey
        ? {
            operatorKey,
            rejectOperatorKey,
          }
        : null,
    [operatorKey, rejectOperatorKey],
  )

  function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextKey = keyDraft.trim()
    if (!nextKey) {
      setKeyError('Escribe la clave de operador.')
      return
    }
    setKeyError(null)
    setOperatorKey(nextKey)
  }

  if (!operatorKey || !value) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-light-surface px-page-margin py-gutter-xl font-body text-light-on-surface">
        <div className="flex w-full max-w-lg flex-col gap-gutter-lg">
          <Link
            to={paths.home}
            className="inline-flex items-center gap-gutter-sm self-start text-light-primary transition-opacity duration-state-change ease-state-change hover:opacity-80"
          >
            <BrandLogo />
          </Link>
          <section className="rounded-lg border border-light-outline-variant/60 bg-light-surface-container-lowest p-gutter-xl">
            <ApiHealthBanner className="mb-gutter-md rounded border" />
            <form className="flex flex-col gap-gutter-md" onSubmit={unlock} noValidate>
              <div className="flex flex-col gap-gutter-sm">
                <h1 className="font-headline text-headline-sm tracking-tight text-light-on-surface">
                  Consola de operador
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Escribe la clave de operador. Se queda en esta pestaña y se
                  olvida al cerrarla.
                </p>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="operatorKey"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Clave de operador
                </label>
                <input
                  id="operatorKey"
                  type="password"
                  autoComplete="off"
                  value={keyDraft}
                  onChange={(event) => setKeyDraft(event.target.value)}
                  className={fieldClassName}
                />
                {keyError ? (
                  <p className="font-body text-body-sm text-destructive" role="alert">
                    {keyError}
                  </p>
                ) : null}
              </div>
              <button
                type="submit"
                className="mt-gutter-sm w-full rounded-md bg-light-primary px-gutter-lg py-gutter-md font-label text-label-lg text-light-on-primary"
              >
                Continuar
              </button>
            </form>
          </section>
        </div>
      </div>
    )
  }

  return (
    <OperatorKeyContext.Provider value={value}>
      {children}
    </OperatorKeyContext.Provider>
  )
}
