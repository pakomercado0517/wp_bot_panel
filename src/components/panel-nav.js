import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { NavLink } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, LogOut, MessagesSquare, Scissors, Store, } from 'lucide-react';
import { listConversations } from '@/api/conversations';
import { queryKeys } from '@/api/query-keys';
import { cn } from '@/lib/utils';
import { paths } from '@/routes/paths';
const navItems = [
    {
        to: paths.panel.conversations,
        label: 'Conversaciones',
        shortLabel: 'Chats',
        icon: MessagesSquare,
        end: false,
        showCount: true,
    },
    {
        to: paths.panel.catalog,
        label: 'Servicios',
        shortLabel: 'Servicios',
        icon: Scissors,
        end: true,
        showCount: false,
    },
    {
        to: paths.panel.agenda,
        label: 'Agenda',
        shortLabel: 'Agenda',
        icon: CalendarDays,
        end: true,
        showCount: false,
    },
    {
        to: paths.panel.business,
        label: 'Negocio',
        shortLabel: 'Negocio',
        icon: Store,
        end: true,
        showCount: false,
    },
];
function useConversationCount() {
    const query = useQuery({
        queryKey: queryKeys.conversations.list(),
        queryFn: listConversations,
        staleTime: 30_000,
    });
    if (!query.data) {
        return null;
    }
    return query.data.length;
}
function NavCount({ count, variant, }) {
    if (count === null) {
        return null;
    }
    if (variant === 'paren') {
        return _jsxs("span", { className: "tabular-nums", children: [" (", count, ")"] });
    }
    return (_jsx("span", { className: "inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-light-primary px-1 text-light-on-primary", children: _jsx("span", { className: "font-label text-label-sm tabular-nums", children: count }) }));
}
function SidebarLink({ to, end, label, icon: Icon, }) {
    return (_jsxs(NavLink, { to: to, end: end, className: ({ isActive }) => cn('flex items-center gap-gutter-sm rounded px-gutter-md py-gutter-sm transition-colors duration-state-change ease-state-change', isActive
            ? 'bg-light-primary-container text-light-on-primary-container'
            : 'text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface'), children: [_jsx(Icon, { className: "size-5 shrink-0", "aria-hidden": true }), _jsx("span", { className: "flex-1 font-label text-label-lg", children: label })] }));
}
export function PanelNav({ variant, user, onLogout, className }) {
    const conversationCount = useConversationCount();
    if (variant === 'sidebar') {
        return (_jsxs("aside", { className: cn('h-full w-60 shrink-0 flex-col border-r border-light-outline-variant bg-light-surface-container-low', className), children: [_jsxs("div", { className: "flex shrink-0 items-center gap-gutter-sm border-b border-light-outline-variant/70 px-gutter-md py-gutter-lg", children: [_jsx("div", { className: "flex size-9 shrink-0 items-center justify-center rounded bg-light-primary text-light-on-primary", children: _jsx(MessagesSquare, { className: "size-5", "aria-hidden": true }) }), _jsx("span", { className: "font-headline text-headline-sm text-light-on-surface", children: "WP Bot Panel" })] }), _jsx("nav", { className: "flex min-h-0 flex-1 flex-col gap-gutter-xs overflow-y-auto px-gutter-sm py-gutter-md", "aria-label": "Principal", children: navItems.map((item) => (_jsx(SidebarLink, { to: item.to, end: item.end, label: item.label, icon: item.icon }, item.to))) }), _jsxs("div", { className: "flex shrink-0 flex-col gap-gutter-sm border-t border-light-outline-variant/70 px-gutter-md py-gutter-md", children: [_jsxs("div", { className: "flex items-center gap-gutter-sm", children: [_jsx("div", { className: "flex size-9 shrink-0 items-center justify-center rounded-full bg-light-secondary-container font-label text-label-md text-light-on-secondary-container", children: user.initials }), _jsxs("div", { className: "min-w-0", children: [_jsx("p", { className: "truncate font-title text-title-md text-light-on-surface", children: user.displayName }), user.displayEmail ? (_jsx("p", { className: "truncate font-body text-body-sm text-light-on-surface-variant", children: user.displayEmail })) : null] })] }), _jsxs("button", { type: "button", onClick: onLogout, className: "inline-flex items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container hover:text-light-on-surface", children: [_jsx(LogOut, { className: "size-4", "aria-hidden": true }), "Cerrar sesi\u00F3n"] })] })] }));
    }
    if (variant === 'bar') {
        return (_jsxs("nav", { "aria-label": "Principal", className: cn('shrink-0 items-center justify-between gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-xs', className), children: [_jsx("ul", { className: "flex min-w-0 items-center gap-gutter-xs overflow-x-auto", children: navItems.map((item) => {
                        const Icon = item.icon;
                        return (_jsx("li", { children: _jsxs(NavLink, { to: item.to, end: item.end, className: ({ isActive }) => cn('inline-flex items-center gap-gutter-xs whitespace-nowrap rounded px-gutter-md py-1.5 font-label text-label-md transition-colors duration-state-change ease-state-change', isActive
                                    ? 'bg-light-secondary-container text-light-on-secondary-container'
                                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'), children: [_jsx(Icon, { className: "size-[18px] shrink-0", "aria-hidden": true }), _jsx("span", { children: item.label }), item.showCount ? (_jsx(NavCount, { count: conversationCount, variant: "badge" })) : null] }) }, item.to));
                    }) }), _jsxs("div", { className: "flex shrink-0 items-center gap-gutter-xs", children: [_jsx("div", { className: "flex size-7 items-center justify-center rounded-full bg-light-surface-container-high font-label text-label-sm text-light-on-surface", children: user.initials }), _jsx("span", { className: "max-w-32 truncate font-title text-title-md text-light-on-surface", children: user.displayName }), _jsx("button", { type: "button", onClick: onLogout, "aria-label": "Cerrar sesi\u00F3n", className: "inline-flex size-8 items-center justify-center rounded text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low hover:text-light-on-surface", children: _jsx(LogOut, { className: "size-4", "aria-hidden": true }) })] })] }));
    }
    return (_jsx("nav", { "aria-label": "Principal", className: cn('sticky bottom-0 z-20 shrink-0 border-t border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]', className), children: _jsx("ul", { className: "grid grid-cols-4 gap-gutter-xs", children: navItems.map((item) => {
                const Icon = item.icon;
                return (_jsx("li", { children: _jsxs(NavLink, { to: item.to, end: item.end, className: ({ isActive }) => cn('flex flex-col items-center justify-center gap-0.5 rounded py-1 font-label text-label-sm transition-colors duration-state-change ease-state-change', isActive
                            ? 'bg-light-secondary-container text-light-on-secondary-container'
                            : 'text-light-on-surface-variant hover:bg-light-surface-container-low'), children: [_jsx(Icon, { className: "size-5", "aria-hidden": true }), _jsxs("span", { className: "max-w-full truncate px-0.5", children: [item.shortLabel, item.showCount ? (_jsx(NavCount, { count: conversationCount, variant: "paren" })) : null] })] }) }, item.to));
            }) }) }));
}
