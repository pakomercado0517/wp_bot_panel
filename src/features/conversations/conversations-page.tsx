import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type Query,
  type QueryKey,
} from "@tanstack/react-query";
import {
  ArrowLeft,
  Bot,
  ChevronRight,
  Headset,
  Info,
  MessageCircle,
  MessagesSquare,
  PowerOff,
  RefreshCw,
  User,
} from "lucide-react";
import { ApiRequestError } from "@/api/client";
import { getBusiness, updateBotStatus } from "@/api/business";
import {
  listConversationMessages,
  listConversations,
  returnHandoff,
  takeHandoff,
} from "@/api/conversations";
import { queryKeys } from "@/api/query-keys";
import type { BusinessSettings } from "@/api/types";
import { FALLBACK_TIME_ZONE } from "@/features/agenda/appointment-time";
import { useBilling } from "@/features/billing/use-billing";
import {
  authorToRole,
  customerDisplayName,
  filterConversations,
  flowStepLabel,
  formatConversationAppointmentLine,
  formatMessageTime,
  formatRelativeActivity,
  handoffToMode,
  type ChatMode,
  type ConversationFilter,
  type MessageRole,
} from "@/features/conversations/conversation-ui";
import { WhatsAppText } from "@/features/conversations/whatsapp-text";
import { cn } from "@/lib/utils";
import { paths } from "@/routes/paths";

/**
 * El backend limita el panel a 100 req / 15 min por IP.
 * Con lista + mensajes en poll, 8s (~225 req) dispara 429 solo con la pestaña abierta.
 * 30s ≈ 60 req / 15 min y deja margen para handoff, bot y Actualizar.
 */
const POLL_MS = 30_000;
/** Distancia (px) al fondo para considerar que el usuario sigue “abajo”. */
const NEAR_BOTTOM_PX = 80;

function isRateLimitedError(error: unknown): boolean {
  return (
    error instanceof ApiRequestError &&
    (error.status === 429 || error.error.code === "RATE_LIMITED")
  );
}

/** Pausa el poll ante 429; el botón Actualizar lo reanuda al invalidar. */
function conversationPollInterval<
  TQueryFnData,
  TError,
  TData,
  TQueryKey extends QueryKey,
>(query: Query<TQueryFnData, TError, TData, TQueryKey>): number | false {
  if (isRateLimitedError(query.state.error)) {
    return false;
  }
  return POLL_MS;
}

function isNearBottom(el: HTMLElement, threshold = NEAR_BOTTOM_PX): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight <= threshold;
}

function scrollElementToBottom(el: HTMLElement): void {
  el.scrollTop = el.scrollHeight;
}

const FILTERS: {
  id: ConversationFilter;
  label: string;
  shortLabel: string;
}[] = [
  { id: "all", label: "Todas", shortLabel: "Todas" },
  { id: "bot", label: "Bot atendiendo", shortLabel: "Bot" },
  { id: "human", label: "En atención humana", shortLabel: "Humano" },
];

const MD_QUERY = "(min-width: 768px)";

function useMdUp(): boolean {
  const [matches, setMatches] = useState(
    () => window.matchMedia(MD_QUERY).matches,
  );

  useEffect(() => {
    const media = window.matchMedia(MD_QUERY);
    const onChange = () => {
      setMatches(media.matches);
    };
    media.addEventListener("change", onChange);
    return () => {
      media.removeEventListener("change", onChange);
    };
  }, []);

  return matches;
}

function customerInitial(name: string): string {
  const first = name.trim()[0];
  return first ? first.toUpperCase() : "?";
}

function modeMeta(mode: ChatMode) {
  if (mode === "human") {
    return {
      text: "En atención humana",
      badgeClass:
        "inline-flex shrink-0 items-center gap-gutter-xs rounded-full bg-warning-container px-gutter-sm py-0.5 font-label text-label-sm text-on-warning-container",
      Icon: User,
    };
  }

  return {
    text: "Bot atendiendo",
    badgeClass:
      "inline-flex shrink-0 items-center gap-gutter-xs rounded-full bg-success-container px-gutter-sm py-0.5 font-label text-label-sm text-on-success-container",
    Icon: Bot,
  };
}

function bubbleClass(role: MessageRole) {
  if (role === "customer") {
    return "rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm text-light-on-surface";
  }
  if (role === "human") {
    return "rounded-md border border-light-outline-variant bg-warning-container/50 px-gutter-md py-gutter-sm text-light-on-surface";
  }
  return "rounded-md border border-light-outline-variant bg-light-surface-container-low px-gutter-md py-gutter-sm text-light-on-surface";
}

function messageLabel(role: MessageRole, customerName: string): string {
  if (role === "customer") {
    return `${customerName} · Cliente`;
  }
  if (role === "human") {
    return "Equipo (desde WhatsApp)";
  }
  return "Asistente (Bot)";
}

function errorMessage(error: unknown, fallback: string): string {
  if (isRateLimitedError(error)) {
    return "Demasiadas peticiones. Espera un momento y pulsa Actualizar.";
  }
  if (error instanceof ApiRequestError) {
    return error.error.message || fallback;
  }
  return fallback;
}

export function ConversationsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { conversationId: routeConversationId } = useParams<{
    conversationId?: string;
  }>();
  const [filter, setFilter] = useState<ConversationFilter>("all");
  const [actionError, setActionError] = useState<string | null>(null);
  const [refreshHint, setRefreshHint] = useState(false);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const scrolledConversationIdRef = useRef<string | null>(null);
  const isMdUp = useMdUp();

  const businessQuery = useQuery({
    queryKey: queryKeys.business.detail(),
    queryFn: getBusiness,
  });
  const timeZone = businessQuery.data?.timezone ?? FALLBACK_TIME_ZONE;
  const billingQuery = useBilling();
  const suspended = billingQuery.data?.status === "SUSPENDED";
  const neverPaid = suspended && billingQuery.data?.paidUntil === null;

  const conversationsQuery = useQuery({
    queryKey: queryKeys.conversations.list(),
    queryFn: listConversations,
    refetchInterval: conversationPollInterval,
  });

  const chats = conversationsQuery.data ?? [];
  const visibleChats = filterConversations(chats, filter);
  const activeId =
    routeConversationId ?? (isMdUp ? (visibleChats[0]?.id ?? null) : null);
  const showList = isMdUp || !routeConversationId;
  const showDetail = isMdUp || Boolean(routeConversationId);

  const activeChat = activeId
    ? (chats.find((chat) => chat.id === activeId) ?? null)
    : null;
  const isMissingRouteChat = Boolean(
    routeConversationId &&
    !conversationsQuery.isLoading &&
    !conversationsQuery.isError &&
    !activeChat,
  );

  const messagesQuery = useQuery({
    queryKey: queryKeys.conversations.messages(activeChat?.id ?? ""),
    queryFn: () => listConversationMessages(activeChat!.id),
    enabled: Boolean(activeChat?.id),
    refetchInterval: conversationPollInterval,
  });

  const botMutation = useMutation({
    mutationFn: updateBotStatus,
    onSuccess: (data) => {
      setActionError(null);
      queryClient.setQueryData<BusinessSettings>(
        queryKeys.business.detail(),
        (prev) => {
          if (!prev) return prev;
          return { ...prev, isBotActive: data.isBotActive };
        },
      );
      void queryClient.invalidateQueries({
        queryKey: queryKeys.business.detail(),
      });
    },
    onError: (error: unknown) => {
      setActionError(errorMessage(error, "No se pudo actualizar el bot."));
    },
  });

  const handoffMutation = useMutation({
    mutationFn: async (conversationId: string) => {
      const chat = chats.find((item) => item.id === conversationId);
      if (!chat) {
        throw new Error("Conversación no encontrada");
      }
      if (handoffToMode(chat.handoffStatus) === "human") {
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
    onError: (error: unknown) => {
      setActionError(
        errorMessage(error, "No se pudo cambiar el control del chat."),
      );
    },
  });

  const botActive = businessQuery.data?.isBotActive ?? true;
  const businessName = businessQuery.data?.name ?? "Negocio";
  const timezone = businessQuery.data?.timezone;

  function selectFilter(next: ConversationFilter) {
    setFilter(next);
  }

  async function handleRefresh() {
    setActionError(null);
    await Promise.all([
      conversationsQuery.refetch(),
      businessQuery.refetch(),
      billingQuery.refetch(),
      activeChat ? messagesQuery.refetch() : Promise.resolve(),
    ]);
    setRefreshHint(true);
    window.setTimeout(() => setRefreshHint(false), 1600);
  }

  function toggleBot() {
    botMutation.mutate({ isBotActive: !botActive });
  }

  function toggleHandoff() {
    if (!activeChat) return;
    handoffMutation.mutate(activeChat.id);
  }

  const handoffIsHuman = activeChat
    ? handoffToMode(activeChat.handoffStatus) === "human"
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
    if (!conversationId || !stickToBottomRef.current) return;
    if (messagesQuery.isLoading) return;
    const container = messagesContainerRef.current;
    if (!container) return;
    scrollElementToBottom(container);
  }, [
    conversationId,
    messages,
    messagesQuery.isLoading,
    messagesQuery.dataUpdatedAt,
  ]);

  function handleMessagesScroll(): void {
    const container = messagesContainerRef.current;
    if (!container) return;
    stickToBottomRef.current = isNearBottom(container);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-between gap-gutter-sm border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm md:gap-gutter-md md:px-gutter-lg">
        <div className="flex min-w-0 items-center gap-gutter-sm">
          <div className="flex size-8 shrink-0 items-center justify-center rounded bg-light-primary text-light-on-primary lg:hidden">
            <MessagesSquare className="size-4.5" aria-hidden />
          </div>
          <div className="flex min-w-0 flex-col md:flex-row md:items-center md:gap-gutter-sm">
            <h1 className="truncate font-headline text-title-lg text-light-on-surface md:text-headline-sm">
              {businessName}
            </h1>
            <span className="truncate font-label text-label-sm text-light-on-surface-variant md:shrink-0 md:rounded md:bg-light-surface-container md:px-gutter-sm md:py-0.5">
              {timezone ?? "Cargando…"}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-gutter-xs md:gap-gutter-sm">
          <div
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors duration-state-change ease-state-change md:gap-gutter-sm md:px-gutter-sm md:py-1.5",
              botActive && !suspended
                ? "bg-success-container text-on-success-container"
                : "bg-light-error-container text-light-on-error-container",
            )}
          >
            {botActive && !suspended ? (
              <Bot className="size-3.5 md:size-4" aria-hidden />
            ) : (
              <PowerOff className="size-3.5 md:size-4" aria-hidden />
            )}
            <span
              id="bot-toggle-label"
              className="whitespace-nowrap font-label text-label-sm md:text-label-md"
            >
              {!botActive
                ? "Bot apagado"
                : suspended
                  ? "Bot suspendido"
                  : "Bot activo"}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={botActive}
              aria-labelledby="bot-toggle-label"
              disabled={botMutation.isPending || businessQuery.isLoading}
              onClick={toggleBot}
              className={cn(
                "relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors duration-state-change ease-state-change  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-60",
                botActive ? "bg-light-primary" : "bg-light-error",
              )}
            >
              <span
                className={cn(
                  "pointer-events-none inline-block size-4 rounded-full bg-light-surface-container-lowest transition-transform duration-state-change ease-state-change",
                  botActive ? "translate-x-4" : "translate-x-0",
                )}
              />
            </button>
          </div>

          <button
            type="button"
            aria-label="Actualizar conversaciones"
            onClick={() => {
              void handleRefresh();
            }}
            className="inline-flex size-8 items-center justify-center gap-gutter-sm rounded border border-light-outline-variant text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low  focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary md:h-9 md:w-auto md:px-gutter-md md:text-light-on-surface"
          >
            <RefreshCw className="size-4.5" aria-hidden />
            <span className="hidden font-label text-label-lg md:inline">
              Actualizar
            </span>
          </button>
        </div>
      </header>

      {refreshHint ? (
        <div
          className="shrink-0 border-b border-light-outline-variant/50 bg-light-surface-container-low px-gutter-lg py-gutter-sm"
          role="status"
        >
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Lista actualizada.
          </p>
        </div>
      ) : null}

      {actionError || conversationsQuery.isError || businessQuery.isError ? (
        <div
          className="shrink-0 border-b border-light-error/30 bg-light-error-container px-gutter-lg py-gutter-sm"
          role="alert"
        >
          <p className="font-body text-body-sm text-light-on-error-container">
            {actionError ??
              errorMessage(
                conversationsQuery.error ?? businessQuery.error,
                "No se pudieron cargar los datos.",
              )}
          </p>
        </div>
      ) : null}

      {suspended ? (
        <div
          className="flex shrink-0 items-center gap-gutter-sm border-b border-light-outline-variant bg-light-error-container px-gutter-md py-gutter-sm text-light-on-error-container md:px-gutter-lg"
          role="alert"
        >
          <PowerOff className="size-4.5 shrink-0 md:size-5" aria-hidden />
          <p className="font-body text-body-sm">
            {neverPaid
              ? "El bot no contesta hasta que registremos tu primer pago. Encenderlo no lo activa."
              : "El bot no contesta por falta de pago. Encenderlo no lo reactiva."}
          </p>
        </div>
      ) : !botActive ? (
        <div
          className="flex shrink-0 items-center justify-between gap-gutter-sm border-b border-light-outline-variant bg-light-error-container px-gutter-md py-gutter-sm text-light-on-error-container md:gap-gutter-md md:px-gutter-lg"
          role="alert"
        >
          <div className="flex min-w-0 items-center gap-gutter-xs md:gap-gutter-sm">
            <PowerOff className="size-4.5 shrink-0 md:size-5" aria-hidden />
            <p className="font-body text-body-sm">
              <strong>Bot apagado:</strong>{" "}
              <span className="md:hidden">El asistente no responderá.</span>
              <span className="hidden md:inline">
                Los clientes escribirán por WhatsApp, pero el asistente no
                responderá automáticamente.
              </span>
            </p>
          </div>
          <button
            type="button"
            disabled={botMutation.isPending}
            onClick={() => botMutation.mutate({ isBotActive: true })}
            className="shrink-0 rounded bg-light-error px-gutter-sm py-1 font-label text-label-sm whitespace-nowrap text-light-on-error transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60 md:py-gutter-xs md:text-label-md"
          >
            <span className="md:hidden">Reactivar</span>
            <span className="hidden md:inline">Reactivar bot</span>
          </button>
        </div>
      ) : null}

      <main className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden md:grid-cols-[280px_1fr] lg:grid-cols-[360px_1fr] lg:grid-rows-1">
        <section
          className={cn(
            "min-h-0 flex-col overflow-hidden border-light-outline-variant bg-light-surface-container-lowest md:border-r",
            showList ? "flex" : "hidden",
          )}
          aria-label="Lista de conversaciones"
        >
          <div className="flex shrink-0 flex-col gap-gutter-sm border-b border-light-outline-variant px-gutter-md py-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2
                id="inbox-heading"
                className="font-headline text-headline-sm text-light-on-surface md:text-title-lg"
              >
                Conversaciones
              </h2>
              <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {chats.length} activas
              </span>
            </div>

            <div
              className="flex items-center gap-gutter-xs overflow-x-auto"
              role="tablist"
              aria-label="Filtrar conversaciones"
            >
              {FILTERS.map((item) => {
                const selected = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => selectFilter(item.id)}
                    className={cn(
                      "rounded-full px-gutter-sm py-1 font-label text-label-md whitespace-nowrap transition-colors duration-state-change ease-state-change md:text-label-sm lg:text-label-md",
                      selected
                        ? "bg-light-secondary-container text-light-on-secondary-container"
                        : "text-light-on-surface-variant hover:bg-light-surface-container-low",
                    )}
                  >
                    {item.shortLabel === item.label ? (
                      item.label
                    ) : (
                      <>
                        <span className="md:hidden lg:inline">
                          {item.label}
                        </span>
                        <span className="hidden md:inline lg:hidden">
                          {item.shortLabel}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <ul
            className="min-h-0 flex-1 divide-y divide-light-outline-variant/50 overflow-y-auto"
            role="listbox"
            aria-label="Chats"
          >
            {conversationsQuery.isLoading ? (
              <li className="px-gutter-md py-gutter-lg">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Cargando conversaciones…
                </p>
              </li>
            ) : visibleChats.length === 0 ? (
              <li className="px-gutter-md py-gutter-lg">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  No hay conversaciones en este filtro.
                </p>
              </li>
            ) : (
              visibleChats.map((chat) => {
                const mode = handoffToMode(chat.handoffStatus);
                const meta = modeMeta(mode);
                const Icon = meta.Icon;
                const selected = chat.id === activeChat?.id;
                const name = customerDisplayName(chat);
                return (
                  <li key={chat.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        void navigate(paths.panel.conversationDetail(chat.id));
                      }}
                      className={cn(
                        "flex w-full flex-col gap-gutter-xs p-gutter-md text-left transition-colors duration-state-change ease-state-change",
                        selected
                          ? "bg-light-surface-container-low"
                          : "bg-light-surface-container-lowest hover:bg-light-surface-container-low",
                      )}
                    >
                      <div className="flex items-start justify-between gap-gutter-sm">
                        <div className="flex min-w-0 flex-col">
                          <span className="truncate font-title text-title-md text-light-on-surface">
                            {name}
                          </span>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                            {chat.customer.phoneNumber}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                          {formatRelativeActivity(chat.lastMessageAt)}
                        </span>
                      </div>
                      <p className="truncate font-body text-body-sm text-light-on-surface-variant">
                        {flowStepLabel(chat.flowStep)}
                      </p>
                      {chat.appointment ? (
                        <p
                          className={cn(
                            "truncate font-body text-body-sm",
                            chat.appointment.status === "CANCELLED"
                              ? "text-light-outline"
                              : "text-light-on-surface",
                          )}
                        >
                          {formatConversationAppointmentLine(
                            chat.appointment,
                            timeZone,
                          )}
                        </p>
                      ) : null}
                      <div className="flex items-center justify-between gap-gutter-sm pt-1">
                        <span className={meta.badgeClass} role="status">
                          <Icon className="size-3.5" aria-hidden />
                          <span className="whitespace-nowrap">{meta.text}</span>
                        </span>
                        <ChevronRight
                          className="size-4.5 shrink-0 text-light-on-surface-variant md:hidden"
                          aria-hidden
                        />
                      </div>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </section>

        <section
          className={cn(
            "min-h-0 flex-col overflow-hidden bg-light-surface",
            showDetail ? "flex" : "hidden",
          )}
          aria-label="Detalle de conversación"
        >
          {activeChat && activeMeta ? (
            <>
              <div className="flex shrink-0 flex-col gap-gutter-sm border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm md:flex-row md:items-center md:justify-between md:py-gutter-md">
                <div className="flex min-w-0 items-center gap-gutter-sm">
                  <button
                    type="button"
                    aria-label="Volver a conversaciones"
                    onClick={() => {
                      void navigate(paths.panel.conversations);
                    }}
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded text-light-on-surface hover:bg-light-surface-container-low md:hidden"
                  >
                    <ArrowLeft className="size-5" aria-hidden />
                  </button>
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-light-secondary-container font-headline text-title-md text-light-on-secondary-container">
                    {customerInitial(customerDisplayName(activeChat))}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <h2
                        id="chat-detail-heading"
                        className="truncate font-headline text-title-lg text-light-on-surface"
                      >
                        {customerDisplayName(activeChat)}
                      </h2>
                      <span className={activeMeta.badgeClass} role="status">
                        <activeMeta.Icon className="size-3.5" aria-hidden />
                        <span className="whitespace-nowrap">
                          {activeMeta.text}
                        </span>
                      </span>
                    </div>
                    <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {activeChat.customer.phoneNumber}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={handoffMutation.isPending}
                  onClick={toggleHandoff}
                  className={cn(
                    "inline-flex w-full shrink-0 items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-sm transition-colors duration-state-change ease-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-60 md:w-auto md:gap-gutter-xs",
                    handoffIsHuman
                      ? "border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low"
                      : "bg-light-primary text-light-on-primary hover:bg-light-primary-container",
                  )}
                >
                  {handoffIsHuman ? (
                    <Bot className="size-4.5" aria-hidden />
                  ) : (
                    <Headset className="size-4.5" aria-hidden />
                  )}
                  <span className="font-label text-label-lg whitespace-nowrap md:text-label-md">
                    {handoffIsHuman ? "Devolver al bot" : "Tomar control"}
                  </span>
                </button>
              </div>

              <div
                ref={messagesContainerRef}
                onScroll={handleMessagesScroll}
                className="flex min-h-0 flex-1 flex-col gap-gutter-md overflow-y-auto bg-light-surface p-gutter-md"
                aria-live="polite"
              >
                {messagesQuery.isLoading ? (
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Cargando mensajes…
                  </p>
                ) : messagesQuery.isError ? (
                  <p className="font-body text-body-md text-light-error">
                    {errorMessage(
                      messagesQuery.error,
                      "No se pudieron cargar los mensajes.",
                    )}
                  </p>
                ) : !messages || messages.length === 0 ? (
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Aún no hay mensajes en este chat.
                  </p>
                ) : (
                  messages.map((message) => {
                    const role = authorToRole(message.author);
                    const isCustomer = role === "customer";
                    const labelColor =
                      role === "human"
                        ? "text-on-warning-container"
                        : role === "bot"
                          ? "text-light-primary"
                          : "text-light-on-surface-variant";
                    return (
                      <div
                        key={message.id}
                        className={cn(
                          "flex max-w-[85%] flex-col gap-gutter-xs",
                          isCustomer
                            ? "items-start self-start"
                            : "items-end self-end",
                        )}
                      >
                        <div className="flex items-center gap-gutter-xs px-1">
                          {role === "bot" ? (
                            <Bot
                              className={cn("size-3.5", labelColor)}
                              aria-hidden
                            />
                          ) : null}
                          {role === "human" ? (
                            <User
                              className={cn("size-3.5", labelColor)}
                              aria-hidden
                            />
                          ) : null}
                          <span
                            className={cn(
                              "font-label text-label-sm",
                              labelColor,
                            )}
                          >
                            {messageLabel(
                              role,
                              customerDisplayName(activeChat),
                            )}
                          </span>
                          {message.createdAt ? (
                            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                              {formatMessageTime(message.createdAt)}
                            </span>
                          ) : null}
                        </div>
                        <div className={bubbleClass(role)}>
                          <WhatsAppText
                            text={message.body}
                            className="whitespace-pre-wrap text-pretty font-body text-body-md"
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="shrink-0 border-t border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
                <div
                  role="alert"
                  className={cn(
                    "flex items-start gap-gutter-sm rounded px-gutter-md py-gutter-sm",
                    handoffIsHuman
                      ? "bg-warning-container text-on-warning-container"
                      : "border border-light-outline-variant bg-light-surface-container-low text-light-on-surface",
                  )}
                >
                  {handoffIsHuman ? (
                    <MessageCircle
                      className="mt-0.5 size-4.5 shrink-0"
                      aria-hidden
                    />
                  ) : (
                    <Info
                      className="mt-0.5 size-4.5 shrink-0 text-light-primary"
                      aria-hidden
                    />
                  )}
                  <p className="text-pretty font-body text-body-sm">
                    {handoffIsHuman
                      ? "Tú tienes el control. Responde al cliente desde tu WhatsApp; el panel no envía mensajes aún."
                      : suspended
                        ? "El bot no está contestando. Responde al cliente desde tu WhatsApp."
                        : "El bot está respondiendo automáticamente. Si necesitas intervenir, presiona “Tomar control” y responde desde tu WhatsApp."}
                  </p>
                </div>
              </div>
            </>
          ) : isMissingRouteChat ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-gutter-md px-gutter-lg py-gutter-xl text-center">
              <p className="font-title text-title-md text-light-on-surface">
                Conversación no encontrada
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                No existe o pertenece a otro negocio.
              </p>
              <Link
                to={paths.panel.conversations}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container"
              >
                Volver a conversaciones
              </Link>
            </div>
          ) : (
            <div className="flex flex-1 items-center justify-center px-gutter-lg py-gutter-xl">
              <p className="font-body text-body-md text-light-on-surface-variant">
                Selecciona una conversación para ver el hilo.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
