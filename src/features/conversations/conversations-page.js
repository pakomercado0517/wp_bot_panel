import { Fragment as _Fragment, jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient, } from '@tanstack/react-query';
import { Bot, Headset, Info, MessageCircle, PowerOff, RefreshCw, User, } from 'lucide-react';
import { ApiRequestError } from '@/api/client';
import { getBusiness, updateBotStatus } from '@/api/business';
import { listConversationMessages, listConversations, returnHandoff, takeHandoff, } from '@/api/conversations';
import { queryKeys } from '@/api/query-keys';
import { FALLBACK_TIME_ZONE } from '@/features/agenda/appointment-time';
import { authorToRole, customerDisplayName, filterConversations, flowStepLabel, formatConversationAppointmentLine, formatMessageTime, formatRelativeActivity, handoffToMode, roleLabel, } from '@/features/conversations/conversation-ui';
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
    { id: 'all', label: 'Todas' },
    { id: 'bot', label: 'Bot atendiendo' },
    { id: 'human', label: 'En atención humana' },
];
function modeMeta(mode) {
    if (mode === 'human') {
        return {
            text: 'En atención humana',
            badgeClass: 'shrink-0 rounded-sm bg-warning-container px-gutter-sm py-px font-label text-label-sm text-on-warning-container',
            avatarClass: 'flex size-10 shrink-0 items-center justify-center rounded-full bg-warning-container text-on-warning-container',
            Icon: Headset,
        };
    }
    return {
        text: 'Bot atendiendo',
        badgeClass: 'shrink-0 rounded-sm bg-light-primary-container px-gutter-sm py-px font-label text-label-sm text-light-on-primary-container',
        avatarClass: 'flex size-10 shrink-0 items-center justify-center rounded-full bg-light-secondary-container text-light-on-secondary-container',
        Icon: User,
    };
}
function bubbleClass(role) {
    if (role === 'customer') {
        return 'max-w-[75%] self-start rounded-md rounded-tl-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm';
    }
    if (role === 'human') {
        return 'max-w-[75%] self-end rounded-md rounded-tr-sm bg-warning-container px-gutter-md py-gutter-sm text-on-warning-container';
    }
    return 'max-w-[75%] self-end rounded-md rounded-tr-sm bg-light-primary-container px-gutter-md py-gutter-sm text-light-on-primary-container';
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
    const activeId = routeConversationId ?? visibleChats[0]?.id ?? null;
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
    const ActiveAvatarIcon = activeMeta?.Icon;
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
    return (_jsxs("div", { className: "flex min-h-0 flex-1 flex-col overflow-hidden", children: [_jsxs("header", { className: "flex shrink-0 items-center justify-between gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md", children: [_jsxs("div", { className: "min-w-0", children: [_jsx("h1", { className: "font-headline text-headline-sm text-light-on-surface", children: businessName }), _jsx("p", { className: "font-body text-body-sm text-light-on-surface-variant", children: timezone ?? 'Cargando…' })] }), _jsxs("div", { className: "flex items-center gap-gutter-md", children: [_jsxs("div", { className: "inline-flex items-center gap-gutter-sm", children: [_jsx("span", { id: "bot-toggle-label", className: cn('font-label text-label-md', botActive
                                            ? 'text-on-success-container'
                                            : 'text-on-warning-container'), children: botActive ? 'Bot activo' : 'Bot apagado' }), _jsx("button", { type: "button", role: "switch", "aria-checked": botActive, "aria-labelledby": "bot-toggle-label", disabled: botMutation.isPending || businessQuery.isLoading, onClick: toggleBot, className: cn('relative h-6 w-11 rounded-full transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-60', botActive ? 'bg-success' : 'bg-light-outline'), children: _jsx("span", { className: cn('absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform duration-state-change ease-state-change', botActive ? 'translate-x-5' : 'translate-x-0') }) })] }), _jsxs("button", { type: "button", onClick: () => {
                                    void handleRefresh();
                                }, className: "inline-flex items-center gap-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary", children: [_jsx(RefreshCw, { className: "size-[18px]", "aria-hidden": true }), _jsx("span", { className: "font-label text-label-lg", children: "Actualizar" })] })] })] }), refreshHint ? (_jsx("div", { className: "shrink-0 border-b border-light-outline-variant/50 bg-light-surface-container-low px-gutter-lg py-gutter-sm", role: "status", children: _jsx("p", { className: "font-body text-body-sm text-light-on-surface-variant", children: "Lista actualizada." }) })) : null, actionError || conversationsQuery.isError || businessQuery.isError ? (_jsx("div", { className: "shrink-0 border-b border-light-error/30 bg-light-error-container px-gutter-lg py-gutter-sm", role: "alert", children: _jsx("p", { className: "font-body text-body-sm text-light-on-error-container", children: actionError ??
                        errorMessage(conversationsQuery.error ?? businessQuery.error, 'No se pudieron cargar los datos.') }) })) : null, !botActive ? (_jsx("div", { className: "shrink-0 border-b border-warning/30 bg-warning-container px-gutter-lg py-gutter-md", role: "status", children: _jsxs("div", { className: "flex flex-wrap items-center justify-between gap-gutter-md", children: [_jsxs("div", { className: "flex min-w-0 items-start gap-gutter-sm", children: [_jsx(PowerOff, { className: "size-5 shrink-0 text-on-warning-container", "aria-hidden": true }), _jsxs("div", { children: [_jsx("p", { className: "font-title text-title-md text-on-warning-container", children: "Bot apagado" }), _jsx("p", { className: "font-body text-body-sm text-on-warning-container/90", children: "Los clientes pueden escribir, pero el asistente no responder\u00E1 hasta que lo reactives." })] })] }), _jsx("button", { type: "button", disabled: botMutation.isPending, onClick: () => botMutation.mutate({ isBotActive: true }), className: "inline-flex items-center gap-gutter-sm rounded bg-warning px-gutter-md py-gutter-sm text-on-warning transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60", children: _jsx("span", { className: "font-label text-label-lg", children: "Reactivar bot" }) })] }) })) : null, _jsxs("main", { className: "grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[360px_1fr] lg:grid-rows-1", children: [_jsxs("section", { className: "flex min-h-0 flex-col overflow-hidden border-r border-light-outline-variant bg-light-surface-container-lowest", "aria-labelledby": "inbox-heading", children: [_jsxs("div", { className: "flex shrink-0 flex-col gap-gutter-md border-b border-light-outline-variant/70 px-gutter-md py-gutter-md", children: [_jsxs("div", { className: "flex items-center justify-between gap-gutter-sm", children: [_jsx("h2", { id: "inbox-heading", className: "font-headline text-headline-sm text-light-on-surface", children: "Conversaciones" }), _jsx(MessageCircle, { className: "size-5 text-light-on-surface-variant", "aria-hidden": true })] }), _jsx("div", { className: "flex flex-wrap gap-gutter-xs", role: "tablist", "aria-label": "Filtros", children: FILTERS.map((item) => {
                                            const selected = filter === item.id;
                                            return (_jsx("button", { type: "button", role: "tab", "aria-selected": selected, onClick: () => selectFilter(item.id), className: cn('rounded px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-state-change ease-state-change', selected
                                                    ? 'bg-light-primary text-light-on-primary'
                                                    : 'bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high'), children: item.label }, item.id));
                                        }) })] }), _jsx("ul", { className: "min-h-0 flex-1 divide-y divide-light-outline-variant/50 overflow-y-auto", role: "listbox", "aria-label": "Chats", children: conversationsQuery.isLoading ? (_jsx("li", { className: "px-gutter-md py-gutter-lg", children: _jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "Cargando conversaciones\u2026" }) })) : visibleChats.length === 0 ? (_jsx("li", { className: "px-gutter-md py-gutter-lg", children: _jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "No hay conversaciones en este filtro." }) })) : (visibleChats.map((chat) => {
                                    const mode = handoffToMode(chat.handoffStatus);
                                    const meta = modeMeta(mode);
                                    const Icon = meta.Icon;
                                    const selected = chat.id === activeChat?.id;
                                    return (_jsx("li", { children: _jsxs("button", { type: "button", role: "option", "aria-selected": selected, onClick: () => {
                                                void navigate(paths.panel.conversationDetail(chat.id));
                                            }, className: cn('flex w-full gap-gutter-md px-gutter-md py-gutter-md text-left transition-colors duration-state-change ease-state-change', selected
                                                ? 'bg-light-surface-container'
                                                : 'hover:bg-light-surface-container-low'), children: [_jsx("div", { className: meta.avatarClass, children: _jsx(Icon, { className: "size-[18px]", "aria-hidden": true }) }), _jsxs("div", { className: "min-w-0 flex-1", children: [_jsxs("div", { className: "flex items-start justify-between gap-gutter-sm", children: [_jsx("p", { className: "font-title text-title-md text-light-on-surface", children: customerDisplayName(chat) }), _jsx("span", { className: meta.badgeClass, children: meta.text })] }), _jsxs("p", { className: "mt-gutter-xs truncate font-body text-body-md text-light-on-surface-variant", children: [flowStepLabel(chat.flowStep), " \u00B7", ' ', formatRelativeActivity(chat.lastMessageAt)] }), chat.appointment ? (_jsx("p", { className: cn('mt-gutter-xs truncate font-body text-body-sm', chat.appointment.status === 'CANCELLED'
                                                                ? 'text-light-outline'
                                                                : 'text-light-on-surface'), children: formatConversationAppointmentLine(chat.appointment, timeZone) })) : null, _jsx("p", { className: "mt-gutter-xs font-mono text-mono-sm text-light-outline", children: chat.customer.phoneNumber })] })] }) }, chat.id));
                                })) })] }), _jsx("section", { className: "flex min-h-0 flex-col overflow-hidden bg-light-surface", "aria-labelledby": "chat-detail-heading", children: activeChat && activeMeta && ActiveAvatarIcon ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "flex shrink-0 items-center justify-between gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md", children: [_jsxs("div", { className: "flex min-w-0 items-center gap-gutter-md", children: [_jsx("div", { className: activeMeta.avatarClass, children: _jsx(ActiveAvatarIcon, { className: "size-[18px]", "aria-hidden": true }) }), _jsxs("div", { className: "min-w-0", children: [_jsxs("div", { className: "flex flex-wrap items-center gap-gutter-sm", children: [_jsx("h2", { id: "chat-detail-heading", className: "truncate font-title text-title-lg text-light-on-surface", children: customerDisplayName(activeChat) }), _jsx("span", { className: activeMeta.badgeClass, children: activeMeta.text })] }), _jsx("p", { className: "font-mono text-mono-sm text-light-outline", children: activeChat.customer.phoneNumber })] })] }), _jsxs("button", { type: "button", disabled: handoffMutation.isPending, onClick: toggleHandoff, className: "inline-flex items-center gap-gutter-sm rounded bg-light-primary px-gutter-md py-gutter-sm text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-60", children: [handoffIsHuman ? (_jsx(Bot, { className: "size-[18px]", "aria-hidden": true })) : (_jsx(Headset, { className: "size-[18px]", "aria-hidden": true })), _jsx("span", { className: "font-label text-label-lg", children: handoffIsHuman ? 'Devolver al bot' : 'Tomar control' })] })] }), _jsx("div", { ref: messagesContainerRef, onScroll: handleMessagesScroll, className: "flex min-h-0 flex-1 flex-col gap-gutter-md overflow-y-auto bg-light-surface-container-low/40 px-gutter-lg py-gutter-lg", "aria-live": "polite", children: messagesQuery.isLoading ? (_jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "Cargando mensajes\u2026" })) : messagesQuery.isError ? (_jsx("p", { className: "font-body text-body-md text-light-error", children: errorMessage(messagesQuery.error, 'No se pudieron cargar los mensajes.') })) : !messages || messages.length === 0 ? (_jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "A\u00FAn no hay mensajes en este chat." })) : (messages.map((message) => {
                                        const role = authorToRole(message.author);
                                        return (_jsxs("div", { className: cn('flex flex-col gap-gutter-xs', role === 'customer' ? 'items-start' : 'items-end'), children: [_jsxs("span", { className: "font-label text-label-sm text-light-on-surface-variant", children: [roleLabel(role), message.createdAt
                                                            ? ` · ${formatMessageTime(message.createdAt)}`
                                                            : null] }), _jsx("div", { className: bubbleClass(role), children: _jsx(WhatsAppText, { text: message.body, className: "whitespace-pre-wrap text-pretty font-body text-body-md" }) })] }, message.id));
                                    })) }), _jsx("div", { className: "shrink-0 border-t border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md", children: _jsxs("div", { className: "flex items-start gap-gutter-sm rounded border border-light-outline-variant/70 bg-light-surface-container-low px-gutter-md py-gutter-md", children: [_jsx(Info, { className: "size-[18px] shrink-0 text-light-primary", "aria-hidden": true }), _jsx("p", { className: "text-pretty font-body text-body-sm text-light-on-surface-variant", children: "Responde desde WhatsApp; el panel no env\u00EDa mensajes a\u00FAn. Cuando termines, devuelve el chat al bot." })] }) })] })) : isMissingRouteChat ? (_jsxs("div", { className: "flex flex-1 flex-col items-center justify-center gap-gutter-md px-gutter-lg py-gutter-xl text-center", children: [_jsx("p", { className: "font-title text-title-md text-light-on-surface", children: "Conversaci\u00F3n no encontrada" }), _jsx("p", { className: "font-body text-body-sm text-light-on-surface-variant", children: "No existe o pertenece a otro negocio." }), _jsx(Link, { to: paths.panel.conversations, className: "rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container", children: "Volver a conversaciones" })] })) : (_jsx("div", { className: "flex flex-1 items-center justify-center px-gutter-lg py-gutter-xl", children: _jsx("p", { className: "font-body text-body-md text-light-on-surface-variant", children: "Selecciona una conversaci\u00F3n para ver el hilo." }) })) })] })] }));
}
