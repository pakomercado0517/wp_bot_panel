export const FALLBACK_TIME_ZONE = 'America/Mexico_City'
export const BOOK_SPAN_DAYS = 30
/** El libro rechaza rangos de más de 92 días, inclusive. */
export const MAX_BOOK_RANGE_DAYS = 92

const WALL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

export function todayInTimeZone(timeZone: string): string {
  return formatWallDate(new Date(), timeZone)
}

/** Suma días de calendario sobre `YYYY-MM-DD`, sin pasar por la zona del navegador. */
export function addCalendarDays(isoDate: string, days: number): string {
  const match = WALL_DATE.exec(isoDate)
  if (!match) {
    return isoDate
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const shifted = new Date(Date.UTC(year, month - 1, day + days))
  const y = shifted.getUTCFullYear()
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0')
  const d = String(shifted.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function inclusiveDayCount(from: string, to: string): number {
  const start = WALL_DATE.exec(from)
  const end = WALL_DATE.exec(to)
  if (!start || !end) {
    return Number.POSITIVE_INFINITY
  }
  const startUtc = Date.UTC(
    Number(start[1]),
    Number(start[2]) - 1,
    Number(start[3]),
  )
  const endUtc = Date.UTC(Number(end[1]), Number(end[2]) - 1, Number(end[3]))
  return Math.round((endUtc - startUtc) / 86_400_000) + 1
}

export function isBookRangeAllowed(from: string, to: string): boolean {
  const count = inclusiveDayCount(from, to)
  return count >= 1 && count <= MAX_BOOK_RANGE_DAYS
}

export function upcomingBookRange(timeZone: string): { from: string; to: string } {
  const from = todayInTimeZone(timeZone)
  return { from, to: addCalendarDays(from, BOOK_SPAN_DAYS) }
}

export function recentBookRange(timeZone: string): { from: string; to: string } {
  const to = todayInTimeZone(timeZone)
  return { from: addCalendarDays(to, -BOOK_SPAN_DAYS), to }
}

export function wallDateKey(iso: string, timeZone: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return formatWallDate(date, timeZone)
}

export function formatClock(iso: string, timeZone: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return formatWithZone(
    date,
    timeZone,
    { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
  )
}

/** Día y hora para confirmaciones y la línea del chat. Ej. «8 dic 2026, 10:00». */
export function formatAppointmentWhen(iso: string, timeZone: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  const day = formatWithZone(date, timeZone, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  const clock = formatClock(iso, timeZone)
  return clock ? `${day}, ${clock}` : day
}

export function formatDayHeading(wallDate: string, today: string): string {
  const longDate = formatWallDateLabel(wallDate)
  if (wallDate === today) {
    return `Hoy · ${longDate}`
  }
  if (wallDate === addCalendarDays(today, 1)) {
    return `Mañana · ${longDate}`
  }
  return longDate
}

export function groupByWallDate<T extends { startsAt: string }>(
  items: readonly T[],
  timeZone: string,
): { date: string; items: T[] }[] {
  const groups: { date: string; items: T[] }[] = []
  for (const item of items) {
    const date = wallDateKey(item.startsAt, timeZone)
    const last = groups[groups.length - 1]
    if (last && last.date === date) {
      last.items.push(item)
    } else {
      groups.push({ date, items: [item] })
    }
  }
  return groups
}

function formatWallDate(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date)
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: FALLBACK_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date)
  }
}

/** Etiqueta de un día de pared `YYYY-MM-DD`, sin interpretar medianoche local. */
function formatWallDateLabel(isoDate: string): string {
  const match = WALL_DATE.exec(isoDate)
  if (!match) {
    return isoDate
  }
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12),
  )
  return new Intl.DateTimeFormat('es-MX', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date)
}

function formatWithZone(
  date: Date,
  timeZone: string,
  options: Intl.DateTimeFormatOptions,
): string {
  try {
    return new Intl.DateTimeFormat('es-MX', { ...options, timeZone }).format(date)
  } catch {
    return new Intl.DateTimeFormat('es-MX', {
      ...options,
      timeZone: FALLBACK_TIME_ZONE,
    }).format(date)
  }
}
