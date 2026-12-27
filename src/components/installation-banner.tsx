import { useQuery } from '@tanstack/react-query'
import { getBusiness, getBusinessWhatsapp } from '@/api/business'
import { queryKeys } from '@/api/query-keys'

export function InstallationBanner() {
  const businessQuery = useQuery({
    queryKey: queryKeys.business.detail(),
    queryFn: getBusiness,
  })
  const whatsappQuery = useQuery({
    queryKey: queryKeys.business.whatsappStatus(),
    queryFn: getBusinessWhatsapp,
  })

  const business = businessQuery.data
  if (!business) {
    return null
  }

  const whatsappOpen = whatsappQuery.data?.state === 'open'
  const installationPending =
    !business.isBotActive &&
    (business.hours.length === 0 || !whatsappOpen)

  if (!installationPending) {
    return null
  }

  return (
    <div
      role="status"
      className="flex shrink-0 border-b border-light-outline-variant/60 bg-light-secondary-container/60 px-gutter-md py-gutter-sm text-light-on-secondary-container md:px-gutter-lg"
    >
      <p className="font-body text-body-sm">
        Tu cuenta ya está creada. En 24 a 48 horas cargamos horarios y
        servicios, y conectamos WhatsApp.
      </p>
    </div>
  )
}
