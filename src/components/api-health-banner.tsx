import { useQuery } from '@tanstack/react-query'
import { RefreshCw, WifiOff } from 'lucide-react'
import { getHealth } from '@/api/health'
import { queryKeys } from '@/api/query-keys'
import { env } from '@/lib/env'
import { cn } from '@/lib/utils'

type ApiHealthBannerProps = {
  className?: string
}

export function ApiHealthBanner({ className }: ApiHealthBannerProps) {
  const healthQuery = useQuery({
    queryKey: queryKeys.health,
    queryFn: getHealth,
    retry: false,
    staleTime: 60_000,
  })

  if (!healthQuery.isError) {
    return null
  }

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-error/30 bg-light-error-container px-gutter-lg py-gutter-sm text-light-on-error-container',
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-gutter-sm">
        <WifiOff className="size-4 shrink-0" aria-hidden />
        <p className="font-body text-body-sm">
          Sin conexión con la API ({env.apiUrl}). Verifica que el backend esté
          en marcha.
        </p>
      </div>
      <button
        type="button"
        disabled={healthQuery.isFetching}
        onClick={() => {
          void healthQuery.refetch()
        }}
        className="inline-flex items-center gap-gutter-xs rounded border border-light-on-error-container/30 px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-state-change ease-state-change hover:bg-light-on-error-container/10 disabled:opacity-60"
      >
        <RefreshCw
          className={cn('size-3.5', healthQuery.isFetching && 'animate-spin')}
          aria-hidden
        />
        Reintentar
      </button>
    </div>
  )
}
