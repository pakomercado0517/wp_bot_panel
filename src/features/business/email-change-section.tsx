import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { requestEmailChange } from '@/api/auth'
import { useAuth } from '@/features/auth/auth-context'
import {
  getAuthSubmitError,
  getRateLimitCooldownMs,
  isRateLimited,
} from '@/features/auth/auth-errors'
import { usePasswordVisibility } from '@/features/auth/use-password-visibility'
import { cn } from '@/lib/utils'

const fieldClassName =
  'w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive'

const emailChangeSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
})

type EmailChangeValues = z.infer<typeof emailChangeSchema>

export function EmailChangeSection() {
  const { user, refreshUser } = useAuth()
  const passwordVisibility = usePasswordVisibility()
  const [isChanging, setIsChanging] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EmailChangeValues>({
    resolver: zodResolver(emailChangeSchema),
    defaultValues: { email: '', password: '' },
  })

  const pendingEmail = user?.pendingEmail ?? null

  function closeForm() {
    setIsChanging(false)
    setFormError(null)
    reset()
  }

  async function onSubmit(values: EmailChangeValues) {
    if (cooldownUntil !== null && Date.now() < cooldownUntil) {
      return
    }
    setFormError(null)
    setNotice(null)
    try {
      await requestEmailChange(values)
      await refreshUser()
      setNotice(`Te enviamos un enlace de confirmación a ${values.email.trim()}.`)
      reset()
      setIsChanging(false)
    } catch (error) {
      if (isRateLimited(error)) {
        setCooldownUntil(Date.now() + getRateLimitCooldownMs())
      }
      setFormError(getAuthSubmitError(error))
    }
  }

  return (
    <section className="flex flex-col gap-gutter-md rounded-md border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
      <div className="flex flex-col gap-gutter-xs">
        <h2 className="font-title text-title-lg text-light-on-surface">
          Cuenta de acceso
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Este correo solo sirve para entrar al panel. Los clientes no lo ven
          en WhatsApp.
        </p>
      </div>

      <dl className="font-body text-body-sm text-light-on-surface-variant">
        <dt className="font-label text-label-sm">Correo actual</dt>
        <dd className="text-light-on-surface">{user?.email ?? '…'}</dd>
      </dl>

      {pendingEmail ? (
        <p
          className="rounded border border-light-outline-variant bg-light-surface-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface"
          role="status"
        >
          Hay un cambio pendiente hacia {pendingEmail}. El inicio de sesión
          sigue en {user?.email ?? 'el correo actual'} hasta que confirmes el
          enlace de esa bandeja.
        </p>
      ) : null}

      {notice ? (
        <p
          className="rounded border border-success/30 bg-success-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-success-container"
          role="status"
        >
          {notice}
        </p>
      ) : null}

      {isChanging ? (
        <form
          onSubmit={(event) => {
            void handleSubmit(onSubmit)(event)
          }}
          className="flex flex-col gap-gutter-md"
        >
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Escribe el correo nuevo y tu contraseña actual. Te enviaremos un
            enlace para confirmarlo.
          </p>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Correo nuevo de acceso
            </span>
            <input
              type="email"
              autoComplete="email"
              className={fieldClassName}
              aria-invalid={Boolean(errors.email)}
              {...register('email')}
            />
            {errors.email ? (
              <span className="font-body text-body-sm text-light-error">
                {errors.email.message}
              </span>
            ) : null}
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Contraseña actual
            </span>
            <input
              type={passwordVisibility.inputType}
              autoComplete="current-password"
              className={fieldClassName}
              aria-invalid={Boolean(errors.password)}
              {...register('password')}
            />
            <button
              type="button"
              onClick={passwordVisibility.toggle}
              className="self-start font-label text-label-md text-light-primary hover:underline"
            >
              {passwordVisibility.visible
                ? 'Ocultar contraseña'
                : 'Mostrar contraseña'}
            </button>
            {errors.password ? (
              <span className="font-body text-body-sm text-light-error">
                {errors.password.message}
              </span>
            ) : null}
          </label>

          {formError ? (
            <p
              className="rounded bg-destructive/10 px-gutter-md py-gutter-sm font-body text-body-sm text-destructive"
              role="alert"
            >
              {formError}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-gutter-md">
            <button
              type="submit"
              disabled={isSubmitting}
              className={cn(
                'inline-flex items-center rounded bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60',
              )}
            >
              {isSubmitting ? 'Enviando…' : 'Enviar enlace'}
            </button>
            <button
              type="button"
              onClick={closeForm}
              disabled={isSubmitting}
              className="inline-flex items-center rounded border border-light-outline-variant px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container disabled:opacity-60"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div>
          <button
            type="button"
            onClick={() => {
              setNotice(null)
              setFormError(null)
              setIsChanging(true)
            }}
            className="inline-flex items-center rounded border border-light-outline-variant px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container"
          >
            Cambiar correo de acceso
          </button>
        </div>
      )}
    </section>
  )
}
