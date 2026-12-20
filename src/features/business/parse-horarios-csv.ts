import type { BusinessHourInput } from '@/api/types'
import { csvHeaderMatches, parseCsvTable } from '@/lib/parse-csv'

export const HORARIOS_CSV_HEADER = [
  'weekday',
  'opensAt',
  'closesAt',
  'breakStartsAt',
  'breakEndsAt',
] as const

const TIME_OF_DAY_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/
const WEEKDAY_PATTERN = /^[0-6]$/

export type HorariosCsvPreviewRow = {
  line: number
  weekday: number
  opensAt: string
  closesAt: string
  breakStartsAt: string | null
  breakEndsAt: string | null
}

export type HorariosCsvResult =
  | { ok: true; hours: BusinessHourInput[]; preview: HorariosCsvPreviewRow[] }
  | { ok: false; fileError: string | null; rowErrors: string[] }

function rowError(line: number, message: string): string {
  return `fila ${line}: ${message}`
}

export function parseHorariosCsv(text: string): HorariosCsvResult {
  const parsed = parseCsvTable(text)
  if (!parsed.ok) {
    return { ok: false, fileError: parsed.error, rowErrors: [] }
  }

  const { header, rows } = parsed.table
  if (!csvHeaderMatches(header, HORARIOS_CSV_HEADER)) {
    return {
      ok: false,
      fileError:
        'El encabezado no coincide. Usa exactamente: weekday,opensAt,closesAt,breakStartsAt,breakEndsAt',
      rowErrors: [],
    }
  }

  if (rows.length === 0) {
    return {
      ok: false,
      fileError: 'El archivo no tiene filas de horario.',
      rowErrors: [],
    }
  }

  if (rows.length > 7) {
    return {
      ok: false,
      fileError: 'El horario semanal admite como máximo 7 días.',
      rowErrors: [],
    }
  }

  const hours: BusinessHourInput[] = []
  const preview: HorariosCsvPreviewRow[] = []
  const rowErrors: string[] = []
  const seenWeekdays = new Set<number>()
  let duplicateWeekday = false

  for (const row of rows) {
    if (row.cells.length !== HORARIOS_CSV_HEADER.length) {
      rowErrors.push(rowError(row.line, 'número de columnas inválido'))
      continue
    }

    const [
      weekdayCell = '',
      opensAtCell = '',
      closesAtCell = '',
      breakStartsAtCell = '',
      breakEndsAtCell = '',
    ] = row.cells

    const weekdayRaw = weekdayCell.trim()
    const opensAt = opensAtCell.trim()
    const closesAt = closesAtCell.trim()
    const breakStartsAtRaw = breakStartsAtCell.trim()
    const breakEndsAtRaw = breakEndsAtCell.trim()

    const errorsBefore = rowErrors.length

    let weekday: number | null = null
    if (!WEEKDAY_PATTERN.test(weekdayRaw)) {
      rowErrors.push(rowError(row.line, 'weekday inválido'))
    } else {
      weekday = Number(weekdayRaw)
      if (seenWeekdays.has(weekday)) {
        duplicateWeekday = true
      } else {
        seenWeekdays.add(weekday)
      }
    }

    const opensValid = TIME_OF_DAY_REGEX.test(opensAt)
    const closesValid = TIME_OF_DAY_REGEX.test(closesAt)
    if (!opensValid) {
      rowErrors.push(rowError(row.line, 'opensAt inválido'))
    }
    if (!closesValid) {
      rowErrors.push(rowError(row.line, 'closesAt inválido'))
    }
    if (opensValid && closesValid && closesAt <= opensAt) {
      rowErrors.push(rowError(row.line, 'closesAt inválido'))
    }

    const hasBreakStart = breakStartsAtRaw.length > 0
    const hasBreakEnd = breakEndsAtRaw.length > 0
    if (hasBreakStart !== hasBreakEnd) {
      rowErrors.push(rowError(row.line, 'hora de comida incompleta'))
    }

    let breakStartsAt: string | undefined
    let breakEndsAt: string | undefined
    if (hasBreakStart && hasBreakEnd) {
      const breakStartValid = TIME_OF_DAY_REGEX.test(breakStartsAtRaw)
      const breakEndValid = TIME_OF_DAY_REGEX.test(breakEndsAtRaw)
      if (!breakStartValid) {
        rowErrors.push(rowError(row.line, 'breakStartsAt inválido'))
      }
      if (!breakEndValid) {
        rowErrors.push(rowError(row.line, 'breakEndsAt inválido'))
      }
      if (
        opensValid &&
        closesValid &&
        breakStartValid &&
        breakEndValid &&
        !(
          opensAt < breakStartsAtRaw &&
          breakStartsAtRaw < breakEndsAtRaw &&
          breakEndsAtRaw < closesAt
        )
      ) {
        rowErrors.push(rowError(row.line, 'hora de comida fuera del horario'))
      }
      if (breakStartValid && breakEndValid) {
        breakStartsAt = breakStartsAtRaw
        breakEndsAt = breakEndsAtRaw
      }
    }

    if (rowErrors.length > errorsBefore || weekday === null) {
      continue
    }

    const hour: BusinessHourInput = {
      weekday,
      opensAt,
      closesAt,
    }
    if (breakStartsAt !== undefined && breakEndsAt !== undefined) {
      hour.breakStartsAt = breakStartsAt
      hour.breakEndsAt = breakEndsAt
    }

    hours.push(hour)
    preview.push({
      line: row.line,
      weekday,
      opensAt,
      closesAt,
      breakStartsAt: breakStartsAt ?? null,
      breakEndsAt: breakEndsAt ?? null,
    })
  }

  if (duplicateWeekday) {
    return {
      ok: false,
      fileError: 'El mismo weekday aparece más de una vez.',
      rowErrors,
    }
  }

  if (rowErrors.length > 0) {
    return { ok: false, fileError: null, rowErrors }
  }

  return { ok: true, hours, preview }
}
