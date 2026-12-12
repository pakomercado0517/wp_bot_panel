import { NavLink } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import {
  CalendarDays,
  LogOut,
  MessagesSquare,
  Scissors,
  Store,
  type LucideIcon,
} from 'lucide-react'
import { listConversations } from '@/api/conversations'
import { queryKeys } from '@/api/query-keys'
import { cn } from '@/lib/utils'
import { paths } from '@/routes/paths'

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
] as const

export type PanelNavUser = {
  displayName: string
  displayEmail: string
  initials: string
}

type PanelNavProps = {
  variant: 'sidebar' | 'bar' | 'tabs'
  user: PanelNavUser
  onLogout: () => void
  className?: string
}

function useConversationCount(): number | null {
  const query = useQuery({
    queryKey: queryKeys.conversations.list(),
    queryFn: listConversations,
    staleTime: 30_000,
  })
  if (!query.data) {
    return null
  }
  return query.data.length
}

function NavCount({
  count,
  variant,
}: {
  count: number | null
  variant: 'badge' | 'paren'
}) {
  if (count === null) {
    return null
  }
  if (variant === 'paren') {
    return <span className="tabular-nums"> ({count})</span>
  }
  return (
    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-light-primary px-1 text-light-on-primary">
      <span className="font-label text-label-sm tabular-nums">{count}</span>
    </span>
  )
}

function SidebarLink({
  to,
  end,
  label,
  icon: Icon,
}: {
  to: string
  end: boolean
  label: string
  icon: LucideIcon
}) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-gutter-sm rounded px-gutter-md py-gutter-sm transition-colors duration-state-change ease-state-change',
          isActive
            ? 'bg-light-primary-container text-light-on-primary-container'
            : 'text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface',
        )
      }
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      <span className="flex-1 font-label text-label-lg">{label}</span>
    </NavLink>
  )
}

export function PanelNav({ variant, user, onLogout, className }: PanelNavProps) {
  const conversationCount = useConversationCount()

  if (variant === 'sidebar') {
    return (
      <aside
        className={cn(
          'h-full w-60 shrink-0 flex-col border-r border-light-outline-variant bg-light-surface-container-low',
          className,
        )}
      >
        <div className="flex shrink-0 items-center gap-gutter-sm border-b border-light-outline-variant/70 px-gutter-md py-gutter-lg">
          <div className="flex size-9 shrink-0 items-center justify-center rounded bg-light-primary text-light-on-primary">
            <MessagesSquare className="size-5" aria-hidden />
          </div>
          <span className="font-headline text-headline-sm text-light-on-surface">
            WP Bot Panel
          </span>
        </div>

        <nav
          className="flex min-h-0 flex-1 flex-col gap-gutter-xs overflow-y-auto px-gutter-sm py-gutter-md"
          aria-label="Principal"
        >
          {navItems.map((item) => (
            <SidebarLink
              key={item.to}
              to={item.to}
              end={item.end}
              label={item.label}
              icon={item.icon}
            />
          ))}
        </nav>

        <div className="flex shrink-0 flex-col gap-gutter-sm border-t border-light-outline-variant/70 px-gutter-md py-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-light-secondary-container font-label text-label-md text-light-on-secondary-container">
              {user.initials}
            </div>
            <div className="min-w-0">
              <p className="truncate font-title text-title-md text-light-on-surface">
                {user.displayName}
              </p>
              {user.displayEmail ? (
                <p className="truncate font-body text-body-sm text-light-on-surface-variant">
                  {user.displayEmail}
                </p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-gutter-sm rounded px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container hover:text-light-on-surface"
          >
            <LogOut className="size-4" aria-hidden />
            Cerrar sesión
          </button>
        </div>
      </aside>
    )
  }

  if (variant === 'bar') {
    return (
      <nav
        aria-label="Principal"
        className={cn(
          'shrink-0 items-center justify-between gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest px-gutter-lg py-gutter-xs',
          className,
        )}
      >
        <ul className="flex min-w-0 items-center gap-gutter-xs overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex items-center gap-gutter-xs whitespace-nowrap rounded px-gutter-md py-1.5 font-label text-label-md transition-colors duration-state-change ease-state-change',
                      isActive
                        ? 'bg-light-secondary-container text-light-on-secondary-container'
                        : 'text-light-on-surface-variant hover:bg-light-surface-container-low',
                    )
                  }
                >
                  <Icon className="size-[18px] shrink-0" aria-hidden />
                  <span>{item.label}</span>
                  {item.showCount ? (
                    <NavCount count={conversationCount} variant="badge" />
                  ) : null}
                </NavLink>
              </li>
            )
          })}
        </ul>

        <div className="flex shrink-0 items-center gap-gutter-xs">
          <div className="flex size-7 items-center justify-center rounded-full bg-light-surface-container-high font-label text-label-sm text-light-on-surface">
            {user.initials}
          </div>
          <span className="max-w-32 truncate font-title text-title-md text-light-on-surface">
            {user.displayName}
          </span>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Cerrar sesión"
            className="inline-flex size-8 items-center justify-center rounded text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low hover:text-light-on-surface"
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        </div>
      </nav>
    )
  }

  return (
    <nav
      aria-label="Principal"
      className={cn(
        'sticky bottom-0 z-20 shrink-0 border-t border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]',
        className,
      )}
    >
      <ul className="grid grid-cols-4 gap-gutter-xs">
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center justify-center gap-0.5 rounded py-1 font-label text-label-sm transition-colors duration-state-change ease-state-change',
                    isActive
                      ? 'bg-light-secondary-container text-light-on-secondary-container'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low',
                  )
                }
              >
                <Icon className="size-5" aria-hidden />
                <span className="max-w-full truncate px-0.5">
                  {item.shortLabel}
                  {item.showCount ? (
                    <NavCount count={conversationCount} variant="paren" />
                  ) : null}
                </span>
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
