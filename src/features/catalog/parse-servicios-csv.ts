import type { CreateCatalogItemBody } from '@/api/types'
import {
  csvHeaderMatches,
  parseCsvTable,
} from '@/lib/parse-csv'

export const SERVICIOS_CSV_HEADER = [
  'name',
  'price',
  'durationMinutes',
  'description',
  'currency',
  'isAvailable',
  'sortOrder',
] as const

const PRICE_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d+)?$/
const POSITIVE_INT_PATTERN = /^[1-9]\d*$/
const INT_PATTERN = /^-?\d+$/

export type ServiciosCsvPreviewRow = {
  line: number
  name: string
  price: number
  durationMinutes: number
  description: string | null
  currency: string | null
  isAvailable: boolean | null
  sortOrder: number | null
}

export type ServiciosCsvResult =
  | { ok: true; items: CreateCatalogItemBody[]; preview: ServiciosCsvPreviewRow[] }
  | { ok: false; fileError: string | null; rowErrors: string[] }

function rowError(line: number, message: string): string {
  return `fila ${line}: ${message}`
}

function optionalText(
  raw: string,
  line: number,
  field: 'description' | 'currency',
  rowErrors: string[],
): string | undefined {
  const trimmed = raw.trim()
  if (raw.length > 0 && trimmed.length === 0) {
    rowErrors.push(rowError(line, `${field} inválido`))
    return undefined
  }
  if (trimmed.length === 0) {
    return undefined
  }
  return trimmed
}

export function parseServiciosCsv(text: string): ServiciosCsvResult {
  const parsed = parseCsvTable(text)
  if (!parsed.ok) {
    return { ok: false, fileError: parsed.error, rowErrors: [] }
  }

  const { header, rows } = parsed.table
  if (!csvHeaderMatches(header, SERVICIOS_CSV_HEADER)) {
    return {
      ok: false,
      fileError:
        'El encabezado no coincide. Usa exactamente: name,price,durationMinutes,description,currency,isAvailable,sortOrder',
      rowErrors: [],
    }
  }

  if (rows.length === 0) {
    return {
      ok: false,
      fileError: 'El archivo no tiene filas de servicios.',
      rowErrors: [],
    }
  }

  if (rows.length > 100) {
    return {
      ok: false,
      fileError: 'Puedes importar como máximo 100 servicios.',
      rowErrors: [],
    }
  }

  const items: CreateCatalogItemBody[] = []
  const preview: ServiciosCsvPreviewRow[] = []
  const rowErrors: string[] = []

  for (const row of rows) {
    if (row.cells.length !== SERVICIOS_CSV_HEADER.length) {
      rowErrors.push(rowError(row.line, 'número de columnas inválido'))
      continue
    }

    const [
      nameRaw = '',
      priceCell = '',
      durationCell = '',
      descriptionRaw = '',
      currencyRaw = '',
      isAvailableCell = '',
      sortOrderCell = '',
    ] = row.cells

    const name = nameRaw.trim()
    const priceRaw = priceCell.trim()
    const durationRaw = durationCell.trim()
    const isAvailableRaw = isAvailableCell.trim()
    const sortOrderRaw = sortOrderCell.trim()

    const errorsBefore = rowErrors.length

    if (name.length === 0) {
      rowErrors.push(rowError(row.line, 'name inválido'))
    }

    let price: number | null = null
    if (!PRICE_PATTERN.test(priceRaw) || Number(priceRaw) <= 0) {
      rowErrors.push(rowError(row.line, 'price inválido'))
    } else {
      price = Number(priceRaw)
    }

    let durationMinutes: number | null = null
    if (!POSITIVE_INT_PATTERN.test(durationRaw)) {
      rowErrors.push(rowError(row.line, 'durationMinutes inválido'))
    } else {
      durationMinutes = Number(durationRaw)
    }

    const description = optionalText(
      descriptionRaw,
      row.line,
      'description',
      rowErrors,
    )
    const currency = optionalText(currencyRaw, row.line, 'currency', rowErrors)

    let isAvailable: boolean | undefined
    if (isAvailableRaw.length > 0) {
      if (isAvailableRaw === 'true') {
        isAvailable = true
      } else if (isAvailableRaw === 'false') {
        isAvailable = false
      } else {
        rowErrors.push(rowError(row.line, 'isAvailable inválido'))
      }
    }

    let sortOrder: number | undefined
    if (sortOrderRaw.length > 0) {
      if (!INT_PATTERN.test(sortOrderRaw)) {
        rowErrors.push(rowError(row.line, 'sortOrder inválido'))
      } else {
        sortOrder = Number(sortOrderRaw)
      }
    }

    if (
      rowErrors.length > errorsBefore ||
      price === null ||
      durationMinutes === null
    ) {
      continue
    }

    const item: CreateCatalogItemBody = {
      name,
      price,
      durationMinutes,
    }
    if (description !== undefined) {
      item.description = description
    }
    if (currency !== undefined) {
      item.currency = currency
    }
    if (isAvailable !== undefined) {
      item.isAvailable = isAvailable
    }
    if (sortOrder !== undefined) {
      item.sortOrder = sortOrder
    }

    items.push(item)
    preview.push({
      line: row.line,
      name,
      price,
      durationMinutes,
      description: description ?? null,
      currency: currency ?? null,
      isAvailable: isAvailable ?? null,
      sortOrder: sortOrder ?? null,
    })
  }

  if (rowErrors.length > 0) {
    return { ok: false, fileError: null, rowErrors }
  }

  return { ok: true, items, preview }
}

export function duplicateCatalogNames(
  items: CreateCatalogItemBody[],
  existingNames: string[],
): string[] {
  const existing = new Set(existingNames)
  const seen = new Set<string>()
  const duplicates: string[] = []

  for (const item of items) {
    if (existing.has(item.name) && !seen.has(item.name)) {
      duplicates.push(item.name)
      seen.add(item.name)
    }
  }

  return duplicates
}
