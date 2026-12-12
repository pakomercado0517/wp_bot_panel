import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, MessagesSquare } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { register as registerAccount } from '@/api/auth'
import { ApiRequestError } from '@/api/client'
import { ApiHealthBanner } from '@/components/api-health-banner'
import {
  getAuthFieldErrors,
  getAuthSubmitError,
  getRateLimitCooldownMs,
  isRateLimited,
} from '@/features/auth/auth-errors'
import {
  detectBrowserTimezone,
  registerDefaultValues,
  registerSchema,
  type RegisterFormValues,
} from '@/features/auth/register-schema'
import { usePasswordVisibility } from '@/features/auth/use-password-visibility'
import { WhatsappQr } from '@/features/operator/whatsapp-qr'
import { paths } from '@/routes/paths'

const fieldClassName =
  'w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-md font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20'

const labelClassName = 'font-label text-label-md text-light-on-surface'

const errorClassName = 'font-body text-body-sm text-destructive'

type CreatedBusiness = {
  businessId: string
  ownerName: string
  businessName: string
  email: string
}

export function AltaPage() {
  const navigate = useNavigate()
  const passwordVisibility = usePasswordVisibility()
  const [operatorKey, setOperatorKey] = useState<string | null>(null)
  const [keyDraft, setKeyDraft] = useState('')
  const [keyError, setKeyError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [created, setCreated] = useState<CreatedBusiness | null>(null)
  const [isCoolingDown, setIsCoolingDown] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: registerDefaultValues,
  })

  useEffect(() => {
    if (!isCoolingDown) {
      return
    }

    const timer = window.setTimeout(
      () => setIsCoolingDown(false),
      getRateLimitCooldownMs(),
    )
    return () => window.clearTimeout(timer)
  }, [isCoolingDown])

  const rejectOperatorKey = useCallback(() => {
    setOperatorKey(null)
    setKeyDraft('')
    setKeyError('La clave no coincide. Escríbela de nuevo.')
  }, [])

  const finishAlta = useCallback(() => {
    if (!created) {
      return
    }
    void navigate(paths.login, {
      replace: true,
      state: {
        altaReady: {
          businessName: created.businessName,
          email: created.email,
        },
      },
    })
  }, [created, navigate])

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

  async function onSubmit(values: RegisterFormValues) {
    if (!operatorKey) {
      return
    }

    setSubmitError(null)
    setCreated(null)

    try {
      const data = await registerAccount(
        {
          ...values,
          timezone: detectBrowserTimezone(),
        },
        operatorKey,
      )
      setCreated({
        businessId: data.user.businessId,
        ownerName: data.user.name,
        businessName: values.businessName,
        email: data.user.email,
      })
      reset(registerDefaultValues)
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        error.error.code === 'OPERATOR_UNAUTHORIZED'
      ) {
        rejectOperatorKey()
        return
      }

      const fieldErrors = getAuthFieldErrors(error)
      for (const [field, message] of Object.entries(fieldErrors)) {
        if (
          field === 'name' ||
          field === 'businessName' ||
          field === 'email' ||
          field === 'password'
        ) {
          setError(field, { message })
        }
      }

      setSubmitError(getAuthSubmitError(error))

      if (isRateLimited(error)) {
        setIsCoolingDown(true)
      }
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-light-surface px-page-margin py-gutter-xl font-body text-light-on-surface">
      <div className="flex w-full max-w-lg flex-col gap-gutter-lg">
        <Link
          to={paths.home}
          className="inline-flex items-center gap-gutter-sm self-start text-light-primary transition-opacity duration-state-change ease-state-change hover:opacity-80"
        >
          <MessagesSquare className="size-6" aria-hidden />
          <span className="font-headline text-title-lg">WP Bot Panel</span>
        </Link>

        <section className="rounded-lg border border-light-outline-variant/60 bg-light-surface-container-lowest p-gutter-xl shadow-[0_1px_2px_color-mix(in_oklab,var(--color-light-on-surface)_6%,transparent)]">
          <ApiHealthBanner className="mb-gutter-md rounded border" />

          {operatorKey === null ? (
            <form className="flex flex-col gap-gutter-md" onSubmit={unlock} noValidate>
              <div className="flex flex-col gap-gutter-sm">
                <h1 className="font-headline text-headline-sm text-light-on-surface tracking-tight">
                  Alta de negocio
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Escribe la clave de operador para dar de alta un negocio.
                  La clave se queda en esta pestaña y se olvida al cerrarla.
                </p>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="operatorKey" className={labelClassName}>
                  Clave de operador
                </label>
                <input
                  id="operatorKey"
                  type="password"
                  autoComplete="off"
                  value={keyDraft}
                  onChange={(event) => setKeyDraft(event.target.value)}
                  aria-invalid={keyError ? true : undefined}
                  className={fieldClassName}
                />
                {keyError ? (
                  <p className={errorClassName} role="alert">
                    {keyError}
                  </p>
                ) : null}
              </div>

              <button
                type="submit"
                className="mt-gutter-sm w-full rounded-md bg-light-primary px-gutter-lg py-gutter-md font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/40"
              >
                Continuar
              </button>
            </form>
          ) : created ? (
            <>
              <div className="mb-gutter-lg flex flex-col gap-gutter-sm">
                <h1 className="font-headline text-headline-sm text-light-on-surface tracking-tight">
                  Conecta WhatsApp
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {created.businessName} ya tiene cuenta. {created.ownerName} entra con{' '}
                  {created.email}. Escanea el código para dejar el número conectado. El
                  asistente queda apagado hasta que lo activen en el panel, cuando
                  horarios y servicios ya estén cargados.
                </p>
              </div>
              <WhatsappQr
                businessId={created.businessId}
                businessName={created.businessName}
                operatorKey={operatorKey}
                onOperatorUnauthorized={rejectOperatorKey}
                onConnected={finishAlta}
              />
            </>
          ) : (
            <>
              <div className="mb-gutter-lg flex flex-col gap-gutter-sm">
                <h1 className="font-headline text-headline-sm text-light-on-surface tracking-tight">
                  Alta de negocio
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Crea la cuenta del dueño. Al terminar, esta pantalla muestra el
                  código para conectar WhatsApp.
                </p>
              </div>

              <form
                className="flex flex-col gap-gutter-md"
                onSubmit={handleSubmit(onSubmit)}
                noValidate
              >
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="name" className={labelClassName}>
                    Nombre del dueño
                  </label>
                  <input
                    id="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Ana Pérez"
                    aria-invalid={errors.name ? true : undefined}
                    className={fieldClassName}
                    {...register('name')}
                  />
                  {errors.name ? (
                    <p className={errorClassName}>{errors.name.message}</p>
                  ) : null}
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="businessName" className={labelClassName}>
                    Nombre del negocio
                  </label>
                  <input
                    id="businessName"
                    type="text"
                    autoComplete="organization"
                    placeholder="Barbería Centro"
                    aria-invalid={errors.businessName ? true : undefined}
                    className={fieldClassName}
                    {...register('businessName')}
                  />
                  {errors.businessName ? (
                    <p className={errorClassName}>{errors.businessName.message}</p>
                  ) : null}
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="email" className={labelClassName}>
                    Email del dueño
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="off"
                    placeholder="dueno@negocio.com"
                    aria-invalid={errors.email ? true : undefined}
                    className={fieldClassName}
                    {...register('email')}
                  />
                  {errors.email ? (
                    <p className={errorClassName}>{errors.email.message}</p>
                  ) : null}
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="password" className={labelClassName}>
                    Contraseña
                  </label>
                  <div className="relative">
                    <input
                      id="password"
                      type={passwordVisibility.inputType}
                      autoComplete="new-password"
                      placeholder="Mín. 8, mayúscula, minúscula y número"
                      aria-invalid={errors.password ? true : undefined}
                      className={`${fieldClassName} pr-12`}
                      {...register('password')}
                    />
                    <button
                      type="button"
                      onClick={passwordVisibility.toggle}
                      className="absolute inset-y-0 right-0 inline-flex items-center px-gutter-md text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:text-light-on-surface"
                      aria-label={
                        passwordVisibility.visible
                          ? 'Ocultar contraseña'
                          : 'Mostrar contraseña'
                      }
                    >
                      {passwordVisibility.visible ? (
                        <EyeOff className="size-5" aria-hidden />
                      ) : (
                        <Eye className="size-5" aria-hidden />
                      )}
                    </button>
                  </div>
                  {errors.password ? (
                    <p className={errorClassName}>{errors.password.message}</p>
                  ) : (
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Mínimo 8 caracteres con mayúscula, minúscula y número.
                    </p>
                  )}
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
                  disabled={isSubmitting || isCoolingDown}
                  className="mt-gutter-sm w-full rounded-md bg-light-primary px-gutter-lg py-gutter-md font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/40 disabled:opacity-60"
                >
                  {isCoolingDown
                    ? 'Espera un momento…'
                    : isSubmitting
                      ? 'Creando negocio…'
                      : 'Dar de alta'}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
