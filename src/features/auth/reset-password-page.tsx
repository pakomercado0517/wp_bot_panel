import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, MessagesSquare } from 'lucide-react'
import { resetPassword } from '@/api/auth'
import { ApiHealthBanner } from '@/components/api-health-banner'
import { getAuthSubmitError } from '@/features/auth/auth-errors'
import { strongPasswordSchema } from '@/features/auth/register-schema'
import { usePasswordVisibility } from '@/features/auth/use-password-visibility'
import { paths } from '@/routes/paths'

const resetSchema = z.object({
  password: strongPasswordSchema,
})

type ResetValues = z.infer<typeof resetSchema>

const fieldClassName =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive'

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')?.trim() ?? ''
  const passwordVisibility = usePasswordVisibility()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: '' },
  })

  async function onSubmit(values: ResetValues) {
    if (!token) {
      setSubmitError('El enlace no contiene un token válido.')
      return
    }
    setSubmitError(null)
    try {
      await resetPassword(token, values.password)
      setDone(true)
    } catch (error) {
      setSubmitError(getAuthSubmitError(error))
    }
  }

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
          aria-labelledby="reset-heading"
          className="flex flex-col gap-gutter-lg rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl"
        >
          <ApiHealthBanner className="rounded border" />
          <header className="flex flex-col gap-gutter-xs">
            <h1
              id="reset-heading"
              className="font-headline text-headline-md text-light-on-surface"
            >
              Nueva contraseña
            </h1>
            <p className="text-pretty font-body text-body-md text-light-on-surface-variant">
              Elige una contraseña segura para tu cuenta.
            </p>
          </header>

          {done ? (
            <div className="flex flex-col gap-gutter-md">
              <p
                className="rounded bg-success-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-success-container"
                role="status"
              >
                Tu contraseña se actualizó correctamente. Ya puedes iniciar
                sesión.
              </p>
              <Link
                to={paths.login}
                className="inline-flex w-full items-center justify-center rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90"
              >
                Ir a iniciar sesión
              </Link>
            </div>
          ) : (
            <form
              className="flex flex-col gap-gutter-md"
              onSubmit={handleSubmit(onSubmit)}
              noValidate
            >
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="reset-password"
                  className="font-label text-label-lg text-light-on-surface"
                >
                  Contraseña
                </label>
                <div className="relative flex items-center">
                  <input
                    id="reset-password"
                    type={passwordVisibility.inputType}
                    autoComplete="new-password"
                    placeholder="Mín. 8, mayúscula, minúscula y número"
                    aria-invalid={errors.password ? true : undefined}
                    className={`${fieldClassName} pr-10`}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={passwordVisibility.toggle}
                    className="absolute right-2 inline-flex size-8 items-center justify-center rounded text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low"
                    aria-label={
                      passwordVisibility.visible
                        ? 'Ocultar contraseña'
                        : 'Mostrar contraseña'
                    }
                  >
                    {passwordVisibility.visible ? (
                      <EyeOff className="size-[18px]" aria-hidden />
                    ) : (
                      <Eye className="size-[18px]" aria-hidden />
                    )}
                  </button>
                </div>
                {errors.password ? (
                  <p className="font-body text-body-sm text-destructive" role="alert">
                    {errors.password.message}
                  </p>
                ) : null}
              </div>

              {submitError ? (
                <p
                  className="rounded bg-destructive/10 px-gutter-md py-gutter-sm font-body text-body-sm text-destructive"
                  role="alert"
                >
                  {submitError}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting || !token}
                className="mt-gutter-xs inline-flex w-full items-center justify-center rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60"
              >
                {isSubmitting ? 'Guardando…' : 'Guardar contraseña'}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  )
}
