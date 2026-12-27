import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { register as registerAccount } from '@/api/auth'
import { ApiHealthBanner } from '@/components/api-health-banner'
import { BrandLogo } from '@/components/brand-logo'
import { useAuth } from '@/features/auth/use-auth'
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
import { PANEL_HOME, paths } from '@/routes/paths'

const fieldClassName =
  'w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-md font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20'

const labelClassName = 'font-label text-label-md text-light-on-surface'

const errorClassName = 'font-body text-body-sm text-destructive'

export function AltaPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const inviteToken = searchParams.get('invite')?.trim() ?? ''
  const { establishSession } = useAuth()
  const passwordVisibility = usePasswordVisibility()
  const confirmPasswordVisibility = usePasswordVisibility()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isCoolingDown, setIsCoolingDown] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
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

  async function onSubmit(values: RegisterFormValues) {
    if (!inviteToken) {
      return
    }

    setSubmitError(null)

    try {
      const data = await registerAccount({
        name: values.name,
        businessName: values.businessName,
        email: values.email,
        password: values.password,
        inviteToken,
        timezone: detectBrowserTimezone(),
      })
      establishSession(data.accessToken, data.user, data.refreshToken)
      void navigate(PANEL_HOME, { replace: true })
    } catch (error) {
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
          <BrandLogo />
        </Link>

        <section className="rounded-lg border border-light-outline-variant/60 bg-light-surface-container-lowest p-gutter-xl shadow-[0_1px_2px_color-mix(in_oklab,var(--color-light-on-surface)_6%,transparent)]">
          <ApiHealthBanner className="mb-gutter-md rounded border" />

          {inviteToken.length === 0 ? (
            <div className="flex flex-col gap-gutter-sm">
              <h1 className="font-headline text-headline-sm text-light-on-surface tracking-tight">
                Alta de negocio
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                El alta se hace con un enlace de invitación. Si ya tienes
                cuenta, entra por el login.
              </p>
              <Link
                to={paths.login}
                className="font-label text-label-md text-light-primary hover:underline"
              >
                Ir a iniciar sesión
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-gutter-lg flex flex-col gap-gutter-sm">
                <h1 className="font-headline text-headline-sm text-light-on-surface tracking-tight">
                  Crea la cuenta de tu negocio
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Elige tu correo y tu contraseña. Después de crear la cuenta
                  vas a poder entrar al panel. La carga de horarios, servicios
                  y la conexión de WhatsApp se hacen en las siguientes 24 a 48
                  horas.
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
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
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

                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="confirmPassword" className={labelClassName}>
                    Confirmar contraseña
                  </label>
                  <div className="relative">
                    <input
                      id="confirmPassword"
                      type={confirmPasswordVisibility.inputType}
                      autoComplete="new-password"
                      placeholder="Repite la contraseña"
                      aria-invalid={errors.confirmPassword ? true : undefined}
                      className={`${fieldClassName} pr-12`}
                      {...register('confirmPassword')}
                    />
                    <button
                      type="button"
                      onClick={confirmPasswordVisibility.toggle}
                      className="absolute inset-y-0 right-0 inline-flex items-center px-gutter-md text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:text-light-on-surface"
                      aria-label={
                        confirmPasswordVisibility.visible
                          ? 'Ocultar confirmación de contraseña'
                          : 'Mostrar confirmación de contraseña'
                      }
                    >
                      {confirmPasswordVisibility.visible ? (
                        <EyeOff className="size-5" aria-hidden />
                      ) : (
                        <Eye className="size-5" aria-hidden />
                      )}
                    </button>
                  </div>
                  {errors.confirmPassword ? (
                    <p className={errorClassName}>
                      {errors.confirmPassword.message}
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
                  disabled={isSubmitting || isCoolingDown}
                  className="mt-gutter-sm w-full rounded-md bg-light-primary px-gutter-lg py-gutter-md font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/40 disabled:opacity-60"
                >
                  {isCoolingDown
                    ? 'Espera un momento…'
                    : isSubmitting
                      ? 'Creando cuenta…'
                      : 'Crear cuenta'}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
