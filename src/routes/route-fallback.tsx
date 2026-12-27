export function RouteFallback() {
  return (
    <div
      className="flex min-h-svh items-center justify-center bg-light-surface px-page-margin font-body text-light-on-surface antialiased"
      role="status"
    >
      <p className="font-body text-body-md text-light-on-surface-variant">
        Cargando…
      </p>
    </div>
  )
}
