import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { ApiRequestError } from "@/api/client";
import { importCatalog } from "@/api/catalog";
import { queryKeys } from "@/api/query-keys";
import type {
  CatalogItem,
  CreateCatalogItemBody,
  ImportCatalogBody,
} from "@/api/types";
import {
  duplicateCatalogNames,
  parseServiciosCsv,
  type ServiciosCsvPreviewRow,
} from "@/features/catalog/parse-servicios-csv";
import { readCsvFile } from "@/lib/parse-csv";

const fieldClassName =
  "w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change file:mr-gutter-sm file:rounded file:border-0 file:bg-light-secondary-container file:px-gutter-sm file:py-1 file:font-label file:text-label-md file:text-light-on-secondary-container";

function importErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return "No se pudo importar el catálogo.";
  }
  switch (error.error.code) {
    case "VALIDATION_ERROR":
      return error.error.message || "Revisa las filas del archivo.";
    case "RATE_LIMITED":
      return "Hay demasiadas peticiones. Espera un momento e inténtalo de nuevo.";
    default:
      return error.error.message || "Ocurrió un error al importar.";
  }
}

function previewAvailability(value: boolean | null): string {
  if (value === null) {
    return "Sí (predeterminado)";
  }
  return value ? "Sí" : "No";
}

export function CatalogCsvImport({
  items,
  importItems,
  onImported,
}: {
  items: CatalogItem[];
  importItems?: (body: ImportCatalogBody) => Promise<CatalogItem[]>;
  onImported?: () => Promise<void> | void;
}) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState<ServiciosCsvPreviewRow[] | null>(null);
  const [pendingItems, setPendingItems] = useState<
    CreateCatalogItemBody[] | null
  >(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importHint, setImportHint] = useState<string | null>(null);

  const importMutation = useMutation({
    mutationFn: (body: ImportCatalogBody) =>
      importItems ? importItems(body) : importCatalog(body),
    onSuccess: async (created) => {
      setImportError(null);
      setFileError(null);
      setRowErrors([]);
      setPreview(null);
      setPendingItems(null);
      setImportHint(
        created.length === 1
          ? "Se agregó 1 servicio al catálogo."
          : `Se agregaron ${created.length} servicios al catálogo.`,
      );
      if (inputRef.current) {
        inputRef.current.value = "";
      }
      if (onImported) {
        await onImported();
        return;
      }
      await queryClient.invalidateQueries({
        queryKey: queryKeys.catalog.list(),
      });
    },
    onError: (error: unknown) => {
      setImportHint(null);
      setImportError(importErrorMessage(error));
    },
  });

  const duplicates =
    pendingItems === null
      ? []
      : duplicateCatalogNames(
          pendingItems,
          items.map((item) => item.name),
        );

  async function handleFileChange(file: File | undefined) {
    setImportError(null);
    setImportHint(null);
    setFileError(null);
    setRowErrors([]);
    setPreview(null);
    setPendingItems(null);

    if (!file) {
      return;
    }

    const read = await readCsvFile(file);
    if (!read.ok) {
      setFileError(read.error);
      return;
    }

    const parsed = parseServiciosCsv(read.text);
    if (!parsed.ok) {
      setFileError(parsed.fileError);
      setRowErrors(parsed.rowErrors);
      return;
    }

    setPreview(parsed.preview);
    setPendingItems(parsed.items);
  }

  function handleImport() {
    if (!pendingItems || pendingItems.length === 0) {
      return;
    }
    setImportError(null);
    setImportHint(null);
    importMutation.mutate({ items: pendingItems });
  }

  return (
    <section
      className="flex flex-col gap-gutter-md rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md md:p-gutter-lg"
      aria-labelledby="catalog-csv-heading"
    >
      <div>
        <h2
          id="catalog-csv-heading"
          className="font-title text-title-lg text-light-on-surface"
        >
          Cargar servicios.csv
        </h2>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          El archivo se lee en el panel. Los servicios se agregan al catálogo
          actual; no se reemplazan. Un archivo por carga, CSV UTF-8 con coma.
        </p>
      </div>

      <label className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-light-on-surface">
          Archivo servicios.csv
        </span>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className={fieldClassName}
          onChange={(event) => {
            void handleFileChange(event.target.files?.[0]);
          }}
        />
      </label>

      {fileError ? (
        <p
          className="rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container"
          role="alert"
        >
          {fileError}
        </p>
      ) : null}

      {rowErrors.length > 0 ? (
        <ul
          className="flex flex-col gap-1 rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container"
          role="alert"
        >
          {rowErrors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      ) : null}

      {preview && pendingItems ? (
        <div className="flex flex-col gap-gutter-sm">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Vista previa: {preview.length}{" "}
            {preview.length === 1 ? "servicio" : "servicios"}. No se envía un
            lote a medias.
          </p>
          {duplicates.length > 0 ? (
            <p
              className="rounded border border-warning/30 bg-warning-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-warning-container"
              role="status"
            >
              Estos nombres ya existen en el catálogo y se agregarán otra vez:{" "}
              {duplicates.join(", ")}.
            </p>
          ) : null}
          <div className="overflow-x-auto">
            <table className="w-full min-w-xl border-collapse text-left">
              <thead>
                <tr className="border-b border-light-outline-variant">
                  <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">
                    Nombre
                  </th>
                  <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">
                    Precio
                  </th>
                  <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">
                    Duración
                  </th>
                  <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">
                    Disponible
                  </th>
                </tr>
              </thead>
              <tbody>
                {preview.map((row) => (
                  <tr
                    key={`${row.line}-${row.name}`}
                    className="border-b border-light-outline-variant/60"
                  >
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface">
                      {row.name}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {row.price} {row.currency ?? "MXN"}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {row.durationMinutes} min
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface">
                      {previewAvailability(row.isAvailable)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            disabled={importMutation.isPending}
            onClick={handleImport}
            className="inline-flex w-fit items-center gap-gutter-xs rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60"
          >
            <Upload className="size-4" aria-hidden />
            {importMutation.isPending ? "Importando…" : "Importar servicios"}
          </button>
        </div>
      ) : null}

      {importError ? (
        <p
          className="rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container"
          role="alert"
        >
          {importError}
        </p>
      ) : null}

      {importHint ? (
        <p
          className="rounded border border-success/30 bg-success-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-success-container"
          role="status"
        >
          {importHint}
        </p>
      ) : null}
    </section>
  );
}
