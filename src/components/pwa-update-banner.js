import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from 'react';
import { registerPwaUpdates } from '@/lib/pwa';
export function PwaUpdateBanner() {
    const [needRefresh, setNeedRefresh] = useState(false);
    const updateRef = useRef(null);
    useEffect(() => {
        const { updateServiceWorker } = registerPwaUpdates({
            onNeedRefresh: () => {
                setNeedRefresh(true);
            },
            onOfflineReady: () => undefined,
        });
        updateRef.current = updateServiceWorker;
    }, []);
    if (!needRefresh) {
        return null;
    }
    return (_jsx("div", { role: "status", className: "fixed inset-x-0 bottom-0 z-50 border-t border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-md shadow-lg", children: _jsxs("div", { className: "mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-gutter-md", children: [_jsx("p", { className: "font-body text-body-md text-light-on-surface", children: "Hay una versi\u00F3n nueva del panel." }), _jsx("button", { type: "button", className: "rounded border border-light-primary bg-light-primary px-gutter-md py-gutter-sm font-label text-label-md text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container", onClick: () => {
                        void updateRef.current?.(true);
                    }, children: "Actualizar" })] }) }));
}
