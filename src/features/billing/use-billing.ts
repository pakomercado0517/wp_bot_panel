import { useQuery } from '@tanstack/react-query'
import { getOwnerBilling } from '@/api/billing'
import { queryKeys } from '@/api/query-keys'

/** Sin polling: la ruta cuenta para el límite de peticiones del panel. */
export function useBilling() {
  return useQuery({
    queryKey: queryKeys.business.billing(),
    queryFn: getOwnerBilling,
    staleTime: 5 * 60_000,
  })
}
