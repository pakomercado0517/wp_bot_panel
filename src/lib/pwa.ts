import { registerSW } from 'virtual:pwa-register'

export type PwaUpdateHandlers = {
  onNeedRefresh: () => void
  onOfflineReady: () => void
}

export function registerPwaUpdates(handlers: PwaUpdateHandlers): {
  updateServiceWorker: (reloadPage?: boolean) => Promise<void>
} {
  const updateServiceWorker = registerSW({
    immediate: true,
    onNeedRefresh: handlers.onNeedRefresh,
    onOfflineReady: handlers.onOfflineReady,
  })

  return { updateServiceWorker }
}
