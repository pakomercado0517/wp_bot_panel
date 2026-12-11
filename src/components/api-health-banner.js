import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, WifiOff } from 'lucide-react';
import { getHealth } from '@/api/health';
import { queryKeys } from '@/api/query-keys';
import { env } from '@/lib/env';
import { cn } from '@/lib/utils';
export function ApiHealthBanner({ className }) {
    const healthQuery = useQuery({
        queryKey: queryKeys.health,
        queryFn: getHealth,
        retry: false,
        staleTime: 60_000,
    });
    if (!healthQuery.isError) {
        return null;
    }
    return (_jsxs("div", { role: "alert", className: cn('flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-error/30 bg-light-error-container px-gutter-lg py-gutter-sm text-light-on-error-container', className), children: [_jsxs("div", { className: "flex min-w-0 items-center gap-gutter-sm", children: [_jsx(WifiOff, { className: "size-4 shrink-0", "aria-hidden": true }), _jsxs("p", { className: "font-body text-body-sm", children: ["Sin conexi\u00F3n con la API (", env.apiUrl, "). Verifica que el backend est\u00E9 en marcha."] })] }), _jsxs("button", { type: "button", disabled: healthQuery.isFetching, onClick: () => {
                    void healthQuery.refetch();
                }, className: "inline-flex items-center gap-gutter-xs rounded border border-light-on-error-container/30 px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-state-change ease-state-change hover:bg-light-on-error-container/10 disabled:opacity-60", children: [_jsx(RefreshCw, { className: cn('size-3.5', healthQuery.isFetching && 'animate-spin'), "aria-hidden": true }), "Reintentar"] })] }));
}
