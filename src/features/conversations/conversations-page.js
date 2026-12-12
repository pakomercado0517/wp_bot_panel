import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient, } from '@tanstack/react-query';
import { ArrowLeft, Bot, ChevronRight, Headset, Info, MessageCircle, MessagesSquare, PowerOff, RefreshCw, User, } from 'lucide-react';
import { ApiRequestError } from '@/api/client';
import { getBusiness, updateBotStatus } from '@/api/business';
import { listConversationMessages, listConversations, returnHandoff, takeHandoff, } from '@/api/conversations';
import { queryKeys } from '@/api/query-keys';
import { FALLBACK_TIME_ZONE } from '@/features/agenda/appointment-time';
import { authorToRole, customerDisplayName, filterConversations, flowStepLabel, formatConversationAppointmentLine, formatMessageTime, formatRelativeActivity, handoffToMode, } from '@/features/conversations/conversation-ui';
import { WhatsAppText } from '@/features/conversations/whatsapp-text';
import { cn } from '@/lib/utils';
import { paths } from '@/routes/paths';
/**
 * El backend limita el panel a 100 req / 15 min por IP.
 * Con lista + mensajes en poll, 8s (~225 req) dispara 429 solo con la pestaña abierta.
 * 30s ≈ 60 req / 15 min y deja margen para handoff, bot y Actualizar.
 */
const POLL_MS = 30_000;
/** Distancia (px) al fondo para considerar que el usuario sigue “abajo”. */
const NEAR_BOTTOM_PX = 80;
function isRateLimitedError(error) {
    return (error instanceof ApiRequestError &&
        (error.status === 429 || error.error.code === 'RATE_LIMITED'));
}
/** Pausa el poll ante 429; el botón Actualizar lo reanuda al invalidar. */
function conversationPollInterval(query) {
    if (isRateLimitedError(query.state.error)) {
        return false;
    }
    return POLL_MS;
}
function isNearBottom(el, threshold = NEAR_BOTTOM_PX) {
    return el.scrollHeight - el.scrollTop - el.clientHeight <= threshold;
}
function scrollElementToBottom(el) {
    el.scrollTop = el.scrollHeight;
}
const FILTERS = [
    { id: 'all', label: 'Todas', shortLabel: 'Todas' },
    { id: 'bot', label: 'Bot atendiendo', shortLabel: 'Bot' },
    { id: 'human', label: 'En atención humana', shortLabel: 'Humano' },
];
const MD_QUERY = '(min-width: 768px)';
function useMdUp() {
    const [matches, setMatches] = useState(() => window.matchMedia(MD_QUERY).matches);
    useEffect(() => {
        const media = window.matchMedia(MD_QUERY);
        const onChange = () => {
            setMatches(media.matches);
        };
        media.addEventListener('change', onChange);
        return () => {
            media.removeEventListener('change', onChange);
        };
    }, []);
    return matches;
}
function customerInitial(name) {
    const first = name.trim()[0];
    return first ? first.toUpperCase() : '?';
}
function modeMeta(mode) {
    if (mode === 'human') {
        return {
            text: 'En atención humana',
            badgeClass: 'inline-flex shrink-0 items-center gap-gutter-xs rounded-full bg-warning-container px-gutter-sm py-0.5 font-label text-label-sm text-on-warning-container',
            Icon: User,
        };
    }
    return {
        text: 'Bot atendiendo',
        badgeClass: 'inline-flex shrink-0 items-center gap-gutter-xs rounded-full bg-success-container px-gutter-sm py-0.5 font-label text-label-sm text-on-success-container',
        Icon: Bot,
    };
}
function bubbleClass(role) {
    if (role === 'customer') {
        return 'rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm text-light-on-surface';
    }
    if (role === 'human') {
        return 'rounded-md border border-light-outline-variant bg-warning-container/50 px-gutter-md py-gutter-sm text-light-on-surface';
    }
    return 'rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm text-light-on-surface';
}
function messageLabel(role, customerName) {
    if (role === 'customer') {
        return `${customerName} · Cliente`;
    }
    if (role === 'human') {
        return 'Equipo (desde WhatsApp)';
    }
    return 'Asistente (Bot)';
}
function errorMessage(error, fallback) {
    if (isRateLimitedError(error)) {
        return 'Demasiadas peticiones. Espera un momento y pulsa Actualizar.';
    }
    if (error instanceof ApiRequestError) {
        return error.error.message || fallback;
    }
    return fallback;
}
export function ConversationsPage() {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const { conversationId: routeConversationId } = useParams();
    const [filter, setFilter] = useState('all');
    const [actionError, setActionError] = useState(null);
    const [refreshHint, setRefreshHint] = useState(false);
    const messagesContainerRef = useRef(null);
    const stickToBottomRef = useRef(true);
    const scrolledConversationIdRef = useRef(null);
    const isMdUp = useMdUp();
    const businessQuery = useQuery({
        queryKey: queryKeys.business.detail(),
        queryFn: getBusiness,
    });
    const timeZone = businessQuery.data?.timezone ?? FALLBACK_TIME_ZONE;
    const conversationsQuery = useQuery({
        queryKey: queryKeys.conversations.list(),
        queryFn: listConversations,
        refetchInterval: conversationPollInterval,
    });
    const chats = conversationsQuery.data ?? [];
    const visibleChats = filterConversations(chats, filter);
    const activeId = routeConversationId ?? (isMdUp ? (visibleChats[0]?.id ?? null) : null);
    const showList = isMdUp || !routeConversationId;
    const showDetail = isMdUp || Boolean(routeConversationId);
    const activeChat = activeId
        ? (chats.find((chat) => chat.id === activeId) ?? null)
        : null;
    const isMissingRouteChat = Boolean(routeConversationId &&
        !conversationsQuery.isLoading &&
        !conversationsQuery.isError &&
        !activeChat);
    const messagesQuery = useQuery({
        queryKey: queryKeys.conversations.messages(activeChat?.id ?? ''),
        queryFn: () => listConversationMessages(activeChat.id),
        enabled: Boolean(activeChat?.id),
        refetchInterval: conversationPollInterval,
    });
    const botMutation = useMutation({
        mutationFn: updateBotStatus,
        onSuccess: (data) => {
            setActionError(null);
            queryClient.setQueryData(queryKeys.business.detail(), (prev) => {
                if (!prev)
                    return prev;
                return { ...prev, isBotActive: data.isBotActive };
            });
            void queryClient.invalidateQueries({
                queryKey: queryKeys.business.detail(),
            });
        },
        onError: (error) => {
            setActionError(errorMessage(error, 'No se pudo actualizar el bot.'));
        },
    });
    const handoffMutation = useMutation({
        mutationFn: async (conversationId) => {
            const chat = chats.find((item) => item.id === conversationId);
            if (!chat) {
                throw new Error('Conversación no encontrada');
            }
            if (handoffToMode(chat.handoffStatus) === 'human') {
                return returnHandoff(conversationId);
            }
            return takeHandoff(conversationId);
        },
        onSuccess: () => {
            setActionError(null);
            void queryClient.invalidateQueries({
                queryKey: queryKeys.conversations.list(),
            });
        },
        onError: (error) => {
            setActionError(errorMessage(error, 'No se pudo cambiar el control del chat.'));
        },
    });
    const botActive = businessQuery.data?.isBotActive ?? true;
    const businessName = businessQuery.data?.name ?? 'Negocio';
    const timezone = businessQuery.data?.timezone;
    function selectFilter(next) {
        setFilter(next);
    }
    async function handleRefresh() {
        setActionError(null);
        await Promise.all([
            conversationsQuery.refetch(),
            businessQuery.refetch(),
            activeChat ? messagesQuery.refetch() : Promise.resolve(),
        ]);
        setRefreshHint(true);
        window.setTimeout(() => setRefreshHint(false), 1600);
    }
    function toggleBot() {
        botMutation.mutate({ isBotActive: !botActive });
    }
    function toggleHandoff() {
        if (!activeChat)
            return;
        handoffMutation.mutate(activeChat.id);
    }
    const handoffIsHuman = activeChat
        ? handoffToMode(activeChat.handoffStatus) === 'human'
        : false;
    const activeMeta = activeChat
        ? modeMeta(handoffToMode(activeChat.handoffStatus))
        : null;
    const messages = messagesQuery.data;
    const conversationId = activeChat?.id ?? null;
    // Al cambiar de conversación, forzar ir al final cuando lleguen/pinten mensajes.
    useLayoutEffect(() => {
        if (conversationId === null) {
            scrolledConversationIdRef.current = null;
            return;
        }
        if (scrolledConversationIdRef.current !== conversationId) {
            scrolledConversationIdRef.current = conversationId;
            stickToBottomRef.current = true;
        }
    }, [conversationId]);
    // Scroll al fondo en carga inicial / refresco si el usuario estaba cerca del final.
    useLayoutEffect(() => {
        if (!conversationId || !stickToBottomRef.current)
            return;
        if (messagesQuery.isLoading)
            return;
        const container = messagesContainerRef.current;
        if (!container)
            return;
        scrollElementToBottom(container);
    }, [conversationId, messages, messagesQuery.isLoading, messagesQuery.dataUpdatedAt]);
    function handleMessagesScroll() {
        const container = messagesContainerRef.current;
        if (!container)
            return;
        stickToBottomRef.current = isNearBottom(container);
    }
    return (_jsxs("div", { className: "flex min-h-0 flex-1 flex-col overflow-hidden", children: [_jsxs("header", { className: "flex shrink-0 items-center justify-between gap-gutter-sm border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm md:gap-gutter-md md:px-gutter-lg", children: [_jsxs("div", { className: "flex min-w-0 items-center gap-gutter-sm", children: [_jsx("div", { className: "flex size-8 shrink-0 items-center justify-center rounded bg-light-primary text-light-on-primary lg:hidden", children: _jsx(MessagesSquare, { className: "size-[18px]", "aria-hidden": true }) }), _jsxs("div", { className: "flex min-w-0 flex-col md:flex-row md:items-center md:gap-gutter-sm", children: [_jsx("h1", { className: "truncate font-headline text-title-lg text-light-on-surface md:text-headline-sm", children: businessName }), _jsx("span", { className: "truncate font-label text-label-sm text-light-on-surface-variant md:shrink-0 md:rounded md:bg-light-surface-container md:px-gutter-sm md:py-0.5", children: timezone ?? 'Cargando…' })] })] }), _jsxs("div", { className: "flex shrink-0 items-center gap-gutter-xs md:gap-gutter-sm", children: [_jsxs("div", { className: cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors duration-state-change ease-state-change md:gap-gutter-sm md:px-gutter-sm md:py-1.5', botActive
                                    ? 'bg-success-container text-on-success-container'
                                    : 'bg-light-error-container text-light-on-error-container'), children: [botActive ? (_jsx(Bot, { className: "size-3.5 md:size-4", "aria-hidden": true })) : (_jsx(PowerOff, { className: "size-3.5 md:size-4", "aria-hidden": true })), _jsx("span", { id: "bot-toggle-label", className: "whitespace-nowrap font-label text-label-sm md:text-label-md", children: botActive ? 'Bot activo' : 'Bot apagado' }), _jsx("button", { type: "button", role: "switch", "aria-checked": botActive, "aria-labelledby": "bot-toggle-label", disabled: botMutation.isPending || businessQuery.isLoading, onClick: toggleBot, className: cn('relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-60', botActive ? 'bg-light-primary' : 'bg-light-error'), children: _jsx("span", { className: cn('pointer-events-none inline-block size-4 rounded-full bg-light-surface-container-lowest transition-transform duration-state-change ease-state-change', botActive ? 'translate-x-4' : 'translate-x-0') }) })] }), _jsxs("button", { type: "button", "aria-label": "Actualizar conversaciones", onClick: () => {
                                    void handleRefresh();
                                }, className: "inline-flex size-8 items-center justify-center gap-gutter-sm rounded border border-light-outline-variant text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary md:h-9 md:w-auto md:px-gutter-md md:text-light-on-surface", children: [_jsx(RefreshCw, { className: "size-[18px]", "aria-hidden": true }), _jsx("span", { className: "hidden font-label text-label-lg md:inline", children: "Actualizar" })] })] })] }), refreshHint ? (_jsx("div", { className: "shrink-0 border-b border-light-outline-variant/50 bg-light-surface-container-low px-gutter-lg py-gutter-sm", role: "status", children: _jsx("p", { className: "font-body text-body-sm text-light-on-surface-variant", children: "Lista actualizada." }) })) : null, actionError || conversationsQuery.isError || businessQuery.isError ? (_jsx("div", { className: "shrink-0 border-b border-light-error/30 bg-light-error-container px-gutter-lg py-gutter-sm", role: "alert", children: _jsx("p", { className: "font-body text-body-sm text-light-on-error-container", children: actionError ??
                        errorMessage(conversationsQuery.error ?? businessQuery.error, 'No se pudieron cargar los datos.') }) })) : null, !botActive ? (_jsxs("div", { className: "flex shrink-0 items-center justify-between gap-gutter-sm border-b border-light-outline-variant bg-light-error-container px-gutter-md py-gutter-sm text-light-on-error-container md:gap-gutter-md md:px-gutter-lg", role: "alert", children: [_jsxs("div", { className: "flex min-w-0 items-center gap-gutter-xs md:gap-gutter-sm", children: [_jsx(PowerOff, { className: "size-[18px] shrink-0 md:size-5", "aria-hidden": true }), _jsxs("p", { className: "font-body text-body-sm", children: [_jsx("strong", { children: "Bot apagado:" }), ' ', _jsx("span", { className: "md:hidden", children: "El asistente no responder\u00E1." }), _jsx("span", { className: "hidden md:inline", children: "Los clientes escribir\u00E1n por WhatsApp, pero el asistente no responder\u00E1 autom\u00E1ticamente." })] })] }), _jsxs("button", { type: "button", disabled: botMutation.isPending, onClick: () => botMutation.mutate({ isBotActive: true }), className: "shrink-0 rounded bg-light-error px-gutter-sm py-1 font-label text-label-sm whitespace-nowrap text-light-on-error transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60 md:py-gutter-xs md:text-label-md", children: [_jsx("span", { className: "md:hidden", children: "Reactivar" }), _jsx("span", { className: "hidden md:inline", children: "Reactivar bot" })] })] })) : null, _jsxs("main", { className: "grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[280px_1fr] lg:grid-cols-[360px_1fr] lg:grid-rows-1", children: [_jsxs("section", { className: cn('min-h-0 flex-col overflow-hidden border-light-outline-variant bg-light-surface-container-lowest md:border-r', showList ? 'flex' : 'hidden'), "aria-label": "Lista de conversaciones", children: [_jsxs("div", { className: "flex shrink-0 flex-col gap-gutter-sm border-b border-light-outline-variant px-gutter-md py-gutter-md", children: [_jsxs("div", { className: "flex items-center justify-between gap-gutter-sm", children: [_jsx("h2", { id: "inbox-heading", className: "font-headline text-headline-sm text-light-on-surface md:text-title-lg", children: "Conversaciones" }), _jsxs("span", { className: "font-body text-body-sm text-light-on-surface-variant tabular-nums", children: [chats.length, " activas"] })] }), _jsx("div", { className: "flex items-center gap-gutter-xs overflow-x-auto", role: "tablist", "aria-label": "Filtrar conversaciones", children: FILTERS.map((item) => {
                                            const selected = filter === item.id;
                                            return (_jsx("button", { type: "button", role: "tab", "aria-selected": selected, onClick: () => selectFilter(item.id), className: cn('rounded-full px-gutter-sm py-1 font-label text-label-md whitespace-nowrap transition-colors duration-state-change ease-state-change md:text-label-sm lg:text-label-md', selected
                                                    ? 'bg-light-secondary-container text-light-on-secondary-container'
                                                    : 'text-light-on-surface-variant hover:bg-light-surface-container-low'), children: item.shortLabel === item.label ? (item.label) : (_jsxs(_Fragment, { children: [_jsx("span", { className: "md:hidden lg:inline", children: item.label }), _jsx("span", { className: "hidden md:inline lg:hidden", children: item.shortLabel })] })) }, item.id));
                                        }) })] }), _jsx("ul", { className: "min-h-0 flex-1 divide-y divide-light-outline-variant/50 overflow-y-auto", role: "listbox", "aria-label": "Chats", children: conversationsQuery.isLoading ? (_jsx("li", { className: "px-gutter-md py-gutter-lg", children: _jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "Cargando conversaciones\u2026" }) })) : visibleChats.length === 0 ? (_jsx("li", { className: "px-gutter-md py-gutter-lg", children: _jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "No hay conversaciones en este filtro." }) })) : (visibleChats.map((chat) => {
                                    const mode = handoffToMode(chat.handoffStatus);
                                    const meta = modeMeta(mode);
                                    const Icon = meta.Icon;
                                    const selected = chat.id === activeChat?.id;
                                    const name = customerDisplayName(chat);
                                    return (_jsx("li", { children: _jsxs("button", { type: "button", role: "option", "aria-selected": selected, onClick: () => {
                                                void navigate(paths.panel.conversationDetail(chat.id));
                                            }, className: cn('flex w-full flex-col gap-gutter-xs p-gutter-md text-left transition-colors duration-state-change ease-state-change', selected
                                                ? 'bg-light-surface-container-low'
                                                : 'bg-light-surface-container-lowest hover:bg-light-surface-container-low'), children: [_jsxs("div", { className: "flex items-start justify-between gap-gutter-sm", children: [_jsxs("div", { className: "flex min-w-0 flex-col", children: [_jsx("span", { className: "truncate font-title text-title-md text-light-on-surface", children: name }), _jsx("span", { className: "font-mono text-mono-sm text-light-on-surface-variant tabular-nums", children: chat.customer.phoneNumber })] }), _jsx("span", { className: "shrink-0 font-mono text-mono-sm text-light-on-surface-variant tabular-nums", children: formatRelativeActivity(chat.lastMessageAt) })] }), _jsx("p", { className: "truncate font-body text-body-sm text-light-on-surface-variant", children: flowStepLabel(chat.flowStep) }), chat.appointment ? (_jsx("p", { className: cn('truncate font-body text-body-sm', chat.appointment.status === 'CANCELLED'
                                                        ? 'text-light-outline'
                                                        : 'text-light-on-surface'), children: formatConversationAppointmentLine(chat.appointment, timeZone) })) : null, _jsxs("div", { className: "flex items-center justify-between gap-gutter-sm pt-1", children: [_jsxs("span", { className: meta.badgeClass, role: "status", children: [_jsx(Icon, { className: "size-3.5", "aria-hidden": true }), _jsx("span", { className: "whitespace-nowrap", children: meta.text })] }), _jsx(ChevronRight, { className: "size-[18px] shrink-0 text-light-on-surface-variant md:hidden", "aria-hidden": true })] })] }) }, chat.id));
                                })) })] }), _jsx("section", { className: cn('min-h-0 flex-col overflow-hidden bg-light-surface', showDetail ? 'flex' : 'hidden'), "aria-label": "Detalle de conversaci\u00F3n", children: activeChat && activeMeta ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "flex shrink-0 flex-col gap-gutter-sm border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm md:flex-row md:items-center md:justify-between md:py-gutter-md", children: [_jsxs("div", { className: "flex min-w-0 items-center gap-gutter-sm", children: [_jsx("button", { type: "button", "aria-label": "Volver a conversaciones", onClick: () => {
                                                        void navigate(paths.panel.conversations);
                                                    }, className: "inline-flex size-8 shrink-0 items-center justify-center rounded text-light-on-surface hover:bg-light-surface-container-low md:hidden", children: _jsx(ArrowLeft, { className: "size-5", "aria-hidden": true }) }), _jsx("div", { className: "flex size-9 shrink-0 items-center justify-center rounded-full bg-light-secondary-container font-headline text-title-md text-light-on-secondary-container", children: customerInitial(customerDisplayName(activeChat)) }), _jsxs("div", { className: "min-w-0 flex-1", children: [_jsxs("div", { className: "flex flex-wrap items-center gap-gutter-xs", children: [_jsx("h2", { id: "chat-detail-heading", className: "truncate font-headline text-title-lg text-light-on-surface", children: customerDisplayName(activeChat) }), _jsxs("span", { className: activeMeta.badgeClass, role: "status", children: [_jsx(activeMeta.Icon, { className: "size-3.5", "aria-hidden": true }), _jsx("span", { className: "whitespace-nowrap", children: activeMeta.text })] })] }), _jsx("p", { className: "font-mono text-mono-sm text-light-on-surface-variant tabular-nums", children: activeChat.customer.phoneNumber })] })] }), _jsxs("button", { type: "button", disabled: handoffMutation.isPending, onClick: toggleHandoff, className: cn('inline-flex w-full shrink-0 items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-sm transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-60 md:w-auto md:gap-gutter-xs', handoffIsHuman
                                                ? 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
                                                : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'), children: [handoffIsHuman ? (_jsx(Bot, { className: "size-[18px]", "aria-hidden": true })) : (_jsx(Headset, { className: "size-[18px]", "aria-hidden": true })), _jsx("span", { className: "font-label text-label-lg whitespace-nowrap md:text-label-md", children: handoffIsHuman ? 'Devolver al bot' : 'Tomar control' })] })] }), _jsx("div", { ref: messagesContainerRef, onScroll: handleMessagesScroll, className: "flex min-h-0 flex-1 flex-col gap-gutter-md overflow-y-auto bg-light-surface p-gutter-md", "aria-live": "polite", children: messagesQuery.isLoading ? (_jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "Cargando mensajes\u2026" })) : messagesQuery.isError ? (_jsx("p", { className: "font-body text-body-md text-light-error", children: errorMessage(messagesQuery.error, 'No se pudieron cargar los mensajes.') })) : !messages || messages.length === 0 ? (_jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "A\u00FAn no hay mensajes en este chat." })) : (messages.map((message) => {
                                        const role = authorToRole(message.author);
                                        const isCustomer = role === 'customer';
                                        const labelColor = role === 'human'
                                            ? 'text-on-warning-container'
                                            : role === 'bot'
                                                ? 'text-light-primary'
                                                : 'text-light-on-surface-variant';
                                        return (_jsxs("div", { className: cn('flex max-w-[85%] flex-col gap-gutter-xs', isCustomer
                                                ? 'items-start self-start'
                                                : 'items-end self-end'), children: [_jsxs("div", { className: "flex items-center gap-gutter-xs px-1", children: [role === 'bot' ? (_jsx(Bot, { className: cn('size-3.5', labelColor), "aria-hidden": true })) : null, role === 'human' ? (_jsx(User, { className: cn('size-3.5', labelColor), "aria-hidden": true })) : null, _jsx("span", { className: cn('font-label text-label-sm', labelColor), children: messageLabel(role, customerDisplayName(activeChat)) }), message.createdAt ? (_jsx("span", { className: "font-mono text-mono-sm text-light-on-surface-variant tabular-nums", children: formatMessageTime(message.createdAt) })) : null] }), _jsx("div", { className: bubbleClass(role), children: _jsx(WhatsAppText, { text: message.body, className: "whitespace-pre-wrap text-pretty font-body text-body-md" }) })] }, message.id));
                                    })) }), _jsx("div", { className: "shrink-0 border-t border-light-outline-variant bg-light-surface-container-lowest p-gutter-md", children: _jsxs("div", { role: "alert", className: cn('flex items-start gap-gutter-sm rounded px-gutter-md py-gutter-sm', handoffIsHuman
                                            ? 'bg-warning-container text-on-warning-container'
                                            : 'border border-light-outline-variant bg-light-surface-container-low text-light-on-surface'), children: [handoffIsHuman ? (_jsx(MessageCircle, { className: "mt-0.5 size-[18px] shrink-0", "aria-hidden": true })) : (_jsx(Info, { className: "mt-0.5 size-[18px] shrink-0 text-light-primary", "aria-hidden": true })), _jsx("p", { className: "text-pretty font-body text-body-sm", children: handoffIsHuman
                                                    ? 'Tú tienes el control. Responde al cliente desde tu WhatsApp; el panel no envía mensajes aún.'
                                                    : 'El bot está respondiendo automáticamente. Si necesitas intervenir, presiona “Tomar control” y responde desde tu WhatsApp.' })] }) })] })) : isMissingRouteChat ? (_jsxs("div", { className: "flex flex-1 flex-col items-center justify-center gap-gutter-md px-gutter-lg py-gutter-xl text-center", children: [_jsx("p", { className: "font-title text-title-md text-light-on-surface", children: "Conversaci\u00F3n no encontrada" }), _jsx("p", { className: "font-body text-body-sm text-light-on-surface-variant", children: "No existe o pertenece a otro negocio." }), _jsx(Link, { to: paths.panel.conversations, className: "rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container", children: "Volver a conversaciones" })] })) : (_jsx("div", { className: "flex flex-1 items-center justify-center px-gutter-lg py-gutter-xl", children: _jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "Selecciona una conversaci\u00F3n para ver el hilo." }) })) })] })] }));
}
