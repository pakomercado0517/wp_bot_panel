import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  useMutation,
  useQuery,
  useQueryClient,
  type Query,
  type QueryKey,
} from '@tanstack/react-query'
import {
  Bot,
  Headset,
  Info,
  MessageCircle,
  PowerOff,
  RefreshCw,
  User,
} from 'lucide-react'
import { ApiRequestError } from '@/api/client'
import { getBusiness, updateBotStatus } from '@/api/business'
import {
  listConversationMessages,
  listConversations,
  returnHandoff,
  takeHandoff,
} from '@/api/conversations'
import { queryKeys } from '@/api/query-keys'
import type { BusinessSettings } from '@/api/types'
import { FALLBACK_TIME_ZONE } from '@/features/agenda/appointment-time'
import {
  authorToRole,
  customerDisplayName,
  filterConversations,
  flowStepLabel,
  formatConversationAppointmentLine,
  formatMessageTime,
  formatRelativeActivity,
  handoffToMode,
  roleLabel,
  type ChatMode,
  type ConversationFilter,
  type MessageRole,
} from '@/features/conversations/conversation-ui'
import { WhatsAppText } from '@/features/conversations/whatsapp-text'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'

/**
 * El backend limita el panel a 100 req / 15 min por IP.
 * Con lista + mensajes en poll, 8s (~225 req) dispara 429 solo con la pestaña abierta.
 * 30s ≈ 60 req / 15 min y deja margen para handoff, bot y Actualizar.
 */
const POLL_MS = 30_000
/** Distancia (px) al fondo para considerar que el usuario sigue “abajo”. */
const NEAR_BOTTOM_PX = 80

function isRateLimitedError(error: unknown): boolean {
  return (
    error instanceof ApiRequestError &&
    (error.status === 429 || error.error.code === 'RATE_LIMITED')
  )
}

/** Pausa el poll ante 429; el botón Actualizar lo reanuda al invalidar. */
function conversationPollInterval<
  TQueryFnData,
  TError,
  TData,
  TQueryKey extends QueryKey,
>(query: Query<TQueryFnData, TError, TData, TQueryKey>): number | false {
  if (isRateLimitedError(query.state.error)) {
    return false
  }
  return POLL_MS
}

function isNearBottom(el: HTMLElement, threshold = NEAR_BOTTOM_PX): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight <= threshold
}

function scrollElementToBottom(el: HTMLElement): void {
  el.scrollTop = el.scrollHeight
}

const FILTERS: { id: ConversationFilter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'bot', label: 'Bot atendiendo' },
  { id: 'human', label: 'En atención humana' },
]

function modeMeta(mode: ChatMode) {
  if (mode === 'human') {
    return {
      text: 'En atención humana',
      badgeClass:
        'shrink-0 rounded-sm bg-warning-container px-gutter-sm py-px font-label text-label-sm text-on-warning-container',
      avatarClass:
        'flex size-10 shrink-0 items-center justify-center rounded-full bg-warning-container text-on-warning-container',
      Icon: Headset,
    }
  }

  return {
    text: 'Bot atendiendo',
    badgeClass:
      'shrink-0 rounded-sm bg-light-primary-container px-gutter-sm py-px font-label text-label-sm text-light-on-primary-container',
    avatarClass:
      'flex size-10 shrink-0 items-center justify-center rounded-full bg-light-secondary-container text-light-on-secondary-container',
    Icon: User,
  }
}

function bubbleClass(role: MessageRole) {
  if (role === 'customer') {
    return 'max-w-[75%] self-start rounded-md rounded-tl-sm border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm'
  }
  if (role === 'human') {
    return 'max-w-[75%] self-end rounded-md rounded-tr-sm bg-warning-container px-gutter-md py-gutter-sm text-on-warning-container'
  }
  return 'max-w-[75%] self-end rounded-md rounded-tr-sm bg-light-primary-container px-gutter-md py-gutter-sm text-light-on-primary-container'
}

function errorMessage(error: unknown, fallback: string): string {
  if (isRateLimitedError(error)) {
    return 'Demasiadas peticiones. Espera un momento y pulsa Actualizar.'
  }
  if (error instanceof ApiRequestError) {
    return error.error.message || fallback
  }
  return fallback
}

export function ConversationsPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { conversationId: routeConversationId } = useParams<{
    conversationId?: string
  }>()
  const [filter, setFilter] = useState<ConversationFilter>('all')
  const [actionError, setActionError] = useState<string | null>(null)
  const [refreshHint, setRefreshHint] = useState(false)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)
  const scrolledConversationIdRef = useRef<string | null>(null)

  const businessQuery = useQuery({
    queryKey: queryKeys.business.detail(),
    queryFn: getBusiness,
  })
  const timeZone = businessQuery.data?.timezone ?? FALLBACK_TIME_ZONE

  const conversationsQuery = useQuery({
    queryKey: queryKeys.conversations.list(),
    queryFn: listConversations,
    refetchInterval: conversationPollInterval,
  })

  const chats = conversationsQuery.data ?? []
  const visibleChats = filterConversations(chats, filter)
  const activeId = routeConversationId ?? visibleChats[0]?.id ?? null

  const activeChat = activeId
    ? (chats.find((chat) => chat.id === activeId) ?? null)
    : null
  const isMissingRouteChat = Boolean(
    routeConversationId &&
      !conversationsQuery.isLoading &&
      !conversationsQuery.isError &&
      !activeChat,
  )

  const messagesQuery = useQuery({
    queryKey: queryKeys.conversations.messages(activeChat?.id ?? ''),
    queryFn: () => listConversationMessages(activeChat!.id),
    enabled: Boolean(activeChat?.id),
    refetchInterval: conversationPollInterval,
  })

  const botMutation = useMutation({
    mutationFn: updateBotStatus,
    onSuccess: (data) => {
      setActionError(null)
      queryClient.setQueryData<BusinessSettings>(
        queryKeys.business.detail(),
        (prev) => {
          if (!prev) return prev
          return { ...prev, isBotActive: data.isBotActive }
        },
      )
      void queryClient.invalidateQueries({
        queryKey: queryKeys.business.detail(),
      })
    },
    onError: (error: unknown) => {
      setActionError(errorMessage(error, 'No se pudo actualizar el bot.'))
    },
  })

  const handoffMutation = useMutation({
    mutationFn: async (conversationId: string) => {
      const chat = chats.find((item) => item.id === conversationId)
      if (!chat) {
        throw new Error('Conversación no encontrada')
      }
      if (handoffToMode(chat.handoffStatus) === 'human') {
        return returnHandoff(conversationId)
      }
      return takeHandoff(conversationId)
    },
    onSuccess: () => {
      setActionError(null)
      void queryClient.invalidateQueries({
        queryKey: queryKeys.conversations.list(),
      })
    },
    onError: (error: unknown) => {
      setActionError(
        errorMessage(error, 'No se pudo cambiar el control del chat.'),
      )
    },
  })

  const botActive = businessQuery.data?.isBotActive ?? true
  const businessName = businessQuery.data?.name ?? 'Negocio'
  const timezone = businessQuery.data?.timezone

  function selectFilter(next: ConversationFilter) {
    setFilter(next)
  }

  async function handleRefresh() {
    setActionError(null)
    await Promise.all([
      conversationsQuery.refetch(),
      businessQuery.refetch(),
      activeChat ? messagesQuery.refetch() : Promise.resolve(),
    ])
    setRefreshHint(true)
    window.setTimeout(() => setRefreshHint(false), 1600)
  }

  function toggleBot() {
    botMutation.mutate({ isBotActive: !botActive })
  }

  function toggleHandoff() {
    if (!activeChat) return
    handoffMutation.mutate(activeChat.id)
  }

  const handoffIsHuman = activeChat
    ? handoffToMode(activeChat.handoffStatus) === 'human'
    : false
  const activeMeta = activeChat
    ? modeMeta(handoffToMode(activeChat.handoffStatus))
    : null
  const ActiveAvatarIcon = activeMeta?.Icon
  const messages = messagesQuery.data
  const conversationId = activeChat?.id ?? null

  // Al cambiar de conversación, forzar ir al final cuando lleguen/pinten mensajes.
  useLayoutEffect(() => {
    if (conversationId === null) {
      scrolledConversationIdRef.current = null
      return
    }
    if (scrolledConversationIdRef.current !== conversationId) {
      scrolledConversationIdRef.current = conversationId
      stickToBottomRef.current = true
    }
  }, [conversationId])

  // Scroll al fondo en carga inicial / refresco si el usuario estaba cerca del final.
  useLayoutEffect(() => {
    if (!conversationId || !stickToBottomRef.current) return
    if (messagesQuery.isLoading) return
    const container = messagesContainerRef.current
    if (!container) return
    scrollElementToBottom(container)
  }, [conversationId, messages, messagesQuery.isLoading, messagesQuery.dataUpdatedAt])

  function handleMessagesScroll(): void {
    const container = messagesContainerRef.current
    if (!container) return
    stickToBottomRef.current = isNearBottom(container)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-between gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md">
        <div className="min-w-0">
          <h1 className="font-headline text-headline-sm text-light-on-surface">
            {businessName}
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {timezone ?? 'Cargando…'}
          </p>
        </div>

        <div className="flex items-center gap-gutter-md">
          <div className="inline-flex items-center gap-gutter-sm">
            <span
              id="bot-toggle-label"
              className={cn(
                'font-label text-label-md',
                botActive
                  ? 'text-on-success-container'
                  : 'text-on-warning-container',
              )}
            >
              {botActive ? 'Bot activo' : 'Bot apagado'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={botActive}
              aria-labelledby="bot-toggle-label"
              disabled={botMutation.isPending || businessQuery.isLoading}
              onClick={toggleBot}
              className={cn(
                'relative h-6 w-11 rounded-full transition-colors duration-state-change ease-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-60',
                botActive ? 'bg-success' : 'bg-light-outline',
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform duration-state-change ease-state-change',
                  botActive ? 'translate-x-5' : 'translate-x-0',
                )}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              void handleRefresh()
            }}
            className="inline-flex items-center gap-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary"
          >
            <RefreshCw className="size-[18px]" aria-hidden />
            <span className="font-label text-label-lg">Actualizar</span>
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
                'No se pudieron cargar los datos.',
              )}
          </p>
        </div>
      ) : null}

      {!botActive ? (
        <div
          className="shrink-0 border-b border-warning/30 bg-warning-container px-gutter-lg py-gutter-md"
          role="status"
        >
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex min-w-0 items-start gap-gutter-sm">
              <PowerOff
                className="size-5 shrink-0 text-on-warning-container"
                aria-hidden
              />
              <div>
                <p className="font-title text-title-md text-on-warning-container">
                  Bot apagado
                </p>
                <p className="font-body text-body-sm text-on-warning-container/90">
                  Los clientes pueden escribir, pero el asistente no responderá
                  hasta que lo reactives.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={botMutation.isPending}
              onClick={() => botMutation.mutate({ isBotActive: true })}
              className="inline-flex items-center gap-gutter-sm rounded bg-warning px-gutter-md py-gutter-sm text-on-warning transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60"
            >
              <span className="font-label text-label-lg">Reactivar bot</span>
            </button>
          </div>
        </div>
      ) : null}

      <main className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[360px_1fr] lg:grid-rows-1">
        <section
          className="flex min-h-0 flex-col overflow-hidden border-r border-light-outline-variant bg-light-surface-container-lowest"
          aria-labelledby="inbox-heading"
        >
          <div className="flex shrink-0 flex-col gap-gutter-md border-b border-light-outline-variant/70 px-gutter-md py-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2
                id="inbox-heading"
                className="font-headline text-headline-sm text-light-on-surface"
              >
                Conversaciones
              </h2>
              <MessageCircle
                className="size-5 text-light-on-surface-variant"
                aria-hidden
              />
            </div>

            <div
              className="flex flex-wrap gap-gutter-xs"
              role="tablist"
              aria-label="Filtros"
            >
              {FILTERS.map((item) => {
                const selected = filter === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => selectFilter(item.id)}
                    className={cn(
                      'rounded px-gutter-sm py-gutter-xs font-label text-label-md transition-colors duration-state-change ease-state-change',
                      selected
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container text-light-on-surface-variant hover:bg-light-surface-container-high',
                    )}
                  >
                    {item.label}
                  </button>
                )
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
                const mode = handoffToMode(chat.handoffStatus)
                const meta = modeMeta(mode)
                const Icon = meta.Icon
                const selected = chat.id === activeChat?.id
                return (
                  <li key={chat.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        void navigate(paths.panel.conversationDetail(chat.id))
                      }}
                      className={cn(
                        'flex w-full gap-gutter-md px-gutter-md py-gutter-md text-left transition-colors duration-state-change ease-state-change',
                        selected
                          ? 'bg-light-surface-container'
                          : 'hover:bg-light-surface-container-low',
                      )}
                    >
                      <div className={meta.avatarClass}>
                        <Icon className="size-[18px]" aria-hidden />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-gutter-sm">
                          <p className="font-title text-title-md text-light-on-surface">
                            {customerDisplayName(chat)}
                          </p>
                          <span className={meta.badgeClass}>{meta.text}</span>
                        </div>
                        <p className="mt-gutter-xs truncate font-body text-body-md text-light-on-surface-variant">
                          {flowStepLabel(chat.flowStep)} ·{' '}
                          {formatRelativeActivity(chat.lastMessageAt)}
                        </p>
                        {chat.appointment ? (
                          <p
                            className={cn(
                              'mt-gutter-xs truncate font-body text-body-sm',
                              chat.appointment.status === 'CANCELLED'
                                ? 'text-light-outline'
                                : 'text-light-on-surface',
                            )}
                          >
                            {formatConversationAppointmentLine(
                              chat.appointment,
                              timeZone,
                            )}
                          </p>
                        ) : null}
                        <p className="mt-gutter-xs font-mono text-mono-sm text-light-outline">
                          {chat.customer.phoneNumber}
                        </p>
                      </div>
                    </button>
                  </li>
                )
              })
            )}
          </ul>
        </section>

        <section
          className="flex min-h-0 flex-col overflow-hidden bg-light-surface"
          aria-labelledby="chat-detail-heading"
        >
          {activeChat && activeMeta && ActiveAvatarIcon ? (
            <>
              <div className="flex shrink-0 items-center justify-between gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md">
                <div className="flex min-w-0 items-center gap-gutter-md">
                  <div className={activeMeta.avatarClass}>
                    <ActiveAvatarIcon className="size-[18px]" aria-hidden />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <h2
                        id="chat-detail-heading"
                        className="truncate font-title text-title-lg text-light-on-surface"
                      >
                        {customerDisplayName(activeChat)}
                      </h2>
                      <span className={activeMeta.badgeClass}>
                        {activeMeta.text}
                      </span>
                    </div>
                    <p className="font-mono text-mono-sm text-light-outline">
                      {activeChat.customer.phoneNumber}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={handoffMutation.isPending}
                  onClick={toggleHandoff}
                  className="inline-flex items-center gap-gutter-sm rounded bg-light-primary px-gutter-md py-gutter-sm text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary disabled:opacity-60"
                >
                  {handoffIsHuman ? (
                    <Bot className="size-[18px]" aria-hidden />
                  ) : (
                    <Headset className="size-[18px]" aria-hidden />
                  )}
                  <span className="font-label text-label-lg">
                    {handoffIsHuman ? 'Devolver al bot' : 'Tomar control'}
                  </span>
                </button>
              </div>

              <div
                ref={messagesContainerRef}
                onScroll={handleMessagesScroll}
                className="flex min-h-0 flex-1 flex-col gap-gutter-md overflow-y-auto bg-light-surface-container-low/40 px-gutter-lg py-gutter-lg"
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
                      'No se pudieron cargar los mensajes.',
                    )}
                  </p>
                ) : !messages || messages.length === 0 ? (
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Aún no hay mensajes en este chat.
                  </p>
                ) : (
                  messages.map((message) => {
                    const role = authorToRole(message.author)
                    return (
                      <div
                        key={message.id}
                        className={cn(
                          'flex flex-col gap-gutter-xs',
                          role === 'customer' ? 'items-start' : 'items-end',
                        )}
                      >
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          {roleLabel(role)}
                          {message.createdAt
                            ? ` · ${formatMessageTime(message.createdAt)}`
                            : null}
                        </span>
                        <div className={bubbleClass(role)}>
                          <WhatsAppText
                            text={message.body}
                            className="whitespace-pre-wrap text-pretty font-body text-body-md"
                          />
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              <div className="shrink-0 border-t border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-md">
                <div className="flex items-start gap-gutter-sm rounded border border-light-outline-variant/70 bg-light-surface-container-low px-gutter-md py-gutter-md">
                  <Info
                    className="size-[18px] shrink-0 text-light-primary"
                    aria-hidden
                  />
                  <p className="text-pretty font-body text-body-sm text-light-on-surface-variant">
                    Responde desde WhatsApp; el panel no envía mensajes aún.
                    Cuando termines, devuelve el chat al bot.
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
  )
}
