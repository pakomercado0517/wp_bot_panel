import { Link } from 'react-router'
import {
  Bot,
  Headset,
  MessagesSquare,
  Power,
  Scissors,
  User,
} from 'lucide-react'
import { paths } from '@/routes/paths'

const capabilities = [
  {
    icon: MessagesSquare,
    title: 'Bandeja de conversaciones',
    body: 'Ve quién escribió, el estado del handoff y la última actividad en un solo lugar.',
  },
  {
    icon: Bot,
    title: 'Bot de WhatsApp',
    body: 'El asistente responde catálogo, citas, ubicación y deriva a humano cuando hace falta.',
  },
  {
    icon: Headset,
    title: 'Tomar el control',
    body: 'Pasa un chat a atención humana y responde desde WhatsApp; el bot se queda en silencio en ese hilo.',
  },
  {
    icon: Scissors,
    title: 'Catálogo y negocio',
    body: 'Actualiza servicios, precios, horarios y textos sin tocar código ni la instancia de WhatsApp.',
  },
] as const

export function HomePage() {
  return (
    <div className="min-h-svh bg-light-surface text-light-on-surface font-body">
      <header className="sticky top-0 z-40 border-b border-light-outline-variant/60 bg-light-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-gutter-md px-page-margin py-gutter-md">
          <Link
            to="/"
            className="font-headline text-title-lg text-light-primary transition-opacity duration-state-change ease-state-change hover:opacity-80"
          >
            WP Bot Panel
          </Link>
          <nav className="flex items-center gap-gutter-sm sm:gap-gutter-md">
            <Link
              to={paths.login}
              className="rounded-md bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90"
            >
              Iniciar sesión
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden border-b border-light-outline-variant/40">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,color-mix(in_oklab,var(--color-light-primary-container)_55%,transparent),transparent_55%),linear-gradient(180deg,var(--color-light-surface)_0%,var(--color-light-surface-container-low)_100%)]"
          />
          <div className="relative mx-auto grid max-w-6xl gap-gutter-xl px-page-margin py-section lg:grid-cols-2 lg:items-center">
            <div className="animate-home-fade-up flex flex-col gap-gutter-lg">
              <p className="font-headline text-headline-sm text-light-primary sm:text-headline-md">
                WP Bot Panel
              </p>
              <h1 className="font-headline text-headline-md text-light-on-surface sm:text-headline-lg">
                Conversaciones de WhatsApp bajo tu control
              </h1>
              <p className="max-w-xl font-body text-body-lg text-light-on-surface-variant">
                Monitorea chats, enciende o apaga el bot, toma el control humano y mantén
                catálogo y datos del negocio al día — pensado para dueños, no para
                desarrolladores.
              </p>
              <div className="flex flex-wrap items-center gap-gutter-md">
                <Link
                  to={paths.login}
                  className="rounded-md bg-light-primary px-gutter-lg py-gutter-md font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90"
                >
                  Iniciar sesión
                </Link>
              </div>
            </div>

            <div
              className="animate-home-preview mx-auto w-full max-w-md lg:mx-0 lg:justify-self-end"
              style={{ animationDelay: '120ms' }}
            >
              <InboxPreview />
            </div>
          </div>
        </section>

        <section
          id="capacidades"
          className="mx-auto max-w-6xl px-page-margin py-section"
        >
          <div className="mb-gutter-xl max-w-2xl animate-home-fade-in">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Todo lo que necesitas para operar el bot
            </h2>
            <p className="mt-gutter-sm font-body text-body-lg text-light-on-surface-variant">
              Un panel operativo: inbox, handoff humano, control global del bot y
              configuración del negocio.
            </p>
          </div>
          <div className="grid gap-gutter-xl sm:grid-cols-2">
            {capabilities.map(({ icon: Icon, title, body }, index) => (
              <article
                key={title}
                className="animate-home-fade-up flex gap-gutter-md"
                style={{ animationDelay: `${160 + index * 60}ms` }}
              >
                <div className="flex size-11 shrink-0 items-center justify-center rounded-md bg-light-primary-container text-light-on-primary-container">
                  <Icon className="size-5" aria-hidden />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <h3 className="font-title text-title-md text-light-on-surface">
                    {title}
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {body}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-light-outline-variant/60 bg-light-surface-container-low">
        <div className="mx-auto flex max-w-6xl flex-col gap-gutter-md px-page-margin py-gutter-xl sm:flex-row sm:items-center sm:justify-between">
          <p className="font-headline text-title-md text-light-primary">
            WP Bot Panel
          </p>
          <nav className="flex flex-wrap gap-gutter-md">
            <a
              href="#capacidades"
              className="font-label text-label-md text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:text-light-on-surface"
            >
              Capacidades
            </a>
            <Link
              to={paths.login}
              className="font-label text-label-md text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:text-light-on-surface"
            >
              Iniciar sesión
            </Link>
          </nav>
          <p className="font-mono text-mono-sm text-light-outline">
            Español · México
          </p>
        </div>
      </footer>
    </div>
  )
}

function InboxPreview() {
  return (
    <div className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest shadow-[0_24px_48px_-24px_color-mix(in_oklab,var(--color-light-on-surface)_28%,transparent)]">
      <div className="flex items-center justify-between gap-gutter-md border-b border-light-outline-variant/70 bg-light-surface-container-low px-gutter-md py-gutter-md">
        <div className="min-w-0">
          <p className="truncate font-title text-title-md text-light-on-surface">
            Barbería Demo
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Conversaciones
          </p>
        </div>
        <span className="inline-flex items-center gap-gutter-xs rounded-sm bg-success-container px-gutter-sm py-gutter-xs font-label text-label-sm text-on-success-container">
          <Power className="size-3.5" aria-hidden />
          Bot activo
        </span>
      </div>

      <ul className="divide-y divide-light-outline-variant/50">
        <li className="flex gap-gutter-md px-gutter-md py-gutter-md">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-light-secondary-container text-light-on-secondary-container">
            <User className="size-4" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-gutter-sm">
              <p className="font-title text-title-md text-light-on-surface">María</p>
              <span className="shrink-0 rounded-sm bg-light-primary-container px-gutter-sm py-px font-label text-label-sm text-light-on-primary-container">
                Bot atendiendo
              </span>
            </div>
            <p className="mt-gutter-xs truncate font-body text-body-md text-light-on-surface-variant">
              Quiero el corte clásico
            </p>
            <p className="mt-gutter-xs font-mono text-mono-sm text-light-outline">
              +52 55 1234 5678
            </p>
          </div>
        </li>
        <li className="flex gap-gutter-md bg-light-surface-container-low/60 px-gutter-md py-gutter-md">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-warning-container text-on-warning-container">
            <Headset className="size-4" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-gutter-sm">
              <p className="font-title text-title-md text-light-on-surface">Luis</p>
              <span className="shrink-0 rounded-sm bg-warning-container px-gutter-sm py-px font-label text-label-sm text-on-warning-container">
                En atención humana
              </span>
            </div>
            <p className="mt-gutter-xs truncate font-body text-body-md text-light-on-surface-variant">
              ¿Tienen lugar mañana?
            </p>
            <p className="mt-gutter-xs font-mono text-mono-sm text-light-outline">
              +52 55 9876 5432
            </p>
          </div>
        </li>
      </ul>

      <div className="border-t border-light-outline-variant/70 bg-light-surface-container-low px-gutter-md py-gutter-md">
        <button
          type="button"
          tabIndex={-1}
          className="flex w-full items-center justify-center gap-gutter-sm rounded-md bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary"
        >
          <Headset className="size-4" aria-hidden />
          Tomar control
        </button>
      </div>
    </div>
  )
}
