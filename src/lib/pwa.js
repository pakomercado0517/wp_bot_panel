import { registerSW } from 'virtual:pwa-register';
export function registerPwaUpdates(handlers) {
    const updateServiceWorker = registerSW({
        immediate: true,
        onNeedRefresh: handlers.onNeedRefresh,
        onOfflineReady: handlers.onOfflineReady,
    });
    return { updateServiceWorker };
}
