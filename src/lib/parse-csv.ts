export type CsvTable = {
  header: string[]
  rows: { line: number; cells: string[] }[]
}

export type CsvTableResult =
  | { ok: true; table: CsvTable }
  | { ok: false; error: string }

const SEMICOLON_ERROR =
  'El archivo usa punto y coma. Exporta un CSV UTF-8 separado por comas.'

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}

function isRowEmpty(cells: string[]): boolean {
  return cells.every((cell) => cell.trim().length === 0)
}

/**
 * Parsea CSV con coma y comillas dobles (RFC 4180).
 * Conserva el texto de cada celda; el recorte lo hace cada plantilla.
 */
export function parseCsvTable(raw: string): CsvTableResult {
  const text = stripBom(raw).replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  if (text.trim().length === 0) {
    return { ok: false, error: 'El archivo está vacío.' }
  }

  const parsedRows: { line: number; cells: string[] }[] = []
  let cells: string[] = []
  let cell = ''
  let inQuotes = false
  let line = 1
  let rowStartLine = 1

  const pushCell = () => {
    cells.push(cell)
    cell = ''
  }

  const pushRow = () => {
    pushCell()
    parsedRows.push({ line: rowStartLine, cells })
    cells = []
  }

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        if (char === '\n') {
          line += 1
        }
        cell += char
      }
      continue
    }

    if (char === '"') {
      inQuotes = true
      continue
    }

    if (char === ',') {
      pushCell()
      continue
    }

    if (char === '\n') {
      pushRow()
      line += 1
      rowStartLine = line
      continue
    }

    cell += char
  }

  if (inQuotes) {
    return { ok: false, error: 'Hay comillas sin cerrar en el archivo.' }
  }

  if (cell.length > 0 || cells.length > 0) {
    pushRow()
  }

  while (
    parsedRows.length > 0 &&
    isRowEmpty(parsedRows[parsedRows.length - 1]!.cells)
  ) {
    parsedRows.pop()
  }

  if (parsedRows.length === 0) {
    return { ok: false, error: 'El archivo está vacío.' }
  }

  const headerRow = parsedRows[0]!
  const headerCells = headerRow.cells.map((value) => value.trim())
  const headerLine = headerCells.join(',')

  if (headerLine.includes(';') && !headerLine.includes(',')) {
    return { ok: false, error: SEMICOLON_ERROR }
  }

  if (headerCells.length === 1 && headerCells[0]!.includes(';')) {
    return { ok: false, error: SEMICOLON_ERROR }
  }

  const dataRows = parsedRows.slice(1)
  for (const row of dataRows) {
    if (isRowEmpty(row.cells)) {
      return {
        ok: false,
        error: `Hay una fila vacía en medio del archivo (fila ${row.line}).`,
      }
    }
    const trimmed = row.cells.map((value) => value.trim())
    if (
      trimmed.length === 1 &&
      trimmed[0]!.includes(';') &&
      !trimmed[0]!.includes(',')
    ) {
      return { ok: false, error: SEMICOLON_ERROR }
    }
  }

  return {
    ok: true,
    table: {
      header: headerCells,
      rows: dataRows,
    },
  }
}

export function csvHeaderMatches(
  actual: string[],
  expected: readonly string[],
): boolean {
  if (actual.length !== expected.length) {
    return false
  }
  return expected.every((column, index) => actual[index] === column)
}

export function isCsvFileName(fileName: string): boolean {
  return fileName.toLowerCase().endsWith('.csv')
}

export async function readCsvFile(
  file: File,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  if (!isCsvFileName(file.name)) {
    return {
      ok: false,
      error:
        'Solo se aceptan archivos .csv. Excel, PDF y otros formatos se rechazan.',
    }
  }

  const text = await file.text()
  const start = stripBom(text).trimStart()
  if (start.startsWith('%PDF') || start.startsWith('PK')) {
    return {
      ok: false,
      error:
        'Solo se aceptan archivos .csv. Excel, PDF y otros formatos se rechazan.',
    }
  }

  return { ok: true, text }
}
