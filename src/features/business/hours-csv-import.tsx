import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { ApiRequestError } from "@/api/client";
import { updateBusiness } from "@/api/business";
import { queryKeys } from "@/api/query-keys";
import type { BusinessHourInput, BusinessSettings } from "@/api/types";
import {
  parseHorariosCsv,
  type HorariosCsvPreviewRow,
} from "@/features/business/parse-horarios-csv";
import { WEEKDAY_LABELS } from "@/features/business/business-schema";
import { readCsvFile } from "@/lib/parse-csv";

const fieldClassName =
  "w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change file:mr-gutter-sm file:rounded file:border-0 file:bg-light-secondary-container file:px-gutter-sm file:py-1 file:font-label file:text-label-md file:text-light-on-secondary-container";

function importErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return "No se pudo importar el horario.";
  }
  switch (error.error.code) {
    case "VALIDATION_ERROR":
      return error.error.message || "Revisa las filas del archivo.";
    case "BUSINESS_NOT_FOUND":
      return "No se encontró el negocio.";
    case "RATE_LIMITED":
      return "Hay demasiadas peticiones. Espera un momento e inténtalo de nuevo.";
    default:
      return error.error.message || "Ocurrió un error al importar.";
  }
}

function weekdayLabel(weekday: number): string {
  return (
    WEEKDAY_LABELS.find((day) => day.weekday === weekday)?.label ??
    `Día ${weekday}`
  );
}

export function HoursCsvImport({
  formIsDirty,
  onImported,
  saveHours,
  queryKey = queryKeys.business.detail(),
}: {
  formIsDirty: boolean;
  onImported: (data: BusinessSettings) => void;
  saveHours?: (hours: BusinessHourInput[]) => Promise<BusinessSettings>;
  queryKey?: readonly unknown[];
}) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState<HorariosCsvPreviewRow[] | null>(null);
  const [pendingHours, setPendingHours] = useState<BusinessHourInput[] | null>(
    null,
  );
  const [importError, setImportError] = useState<string | null>(null);
  const [importHint, setImportHint] = useState<string | null>(null);

  const importMutation = useMutation({
    mutationFn: (hours: BusinessHourInput[]) =>
      saveHours ? saveHours(hours) : updateBusiness({ hours }),
    onSuccess: (data) => {
      setImportError(null);
      setFileError(null);
      setRowErrors([]);
      setPreview(null);
      setPendingHours(null);
      setImportHint("Horario reemplazado con el archivo.");
      if (inputRef.current) {
        inputRef.current.value = "";
      }
      queryClient.setQueryData(queryKey, data);
      onImported(data);
    },
    onError: (error: unknown) => {
      setImportHint(null);
      setImportError(importErrorMessage(error));
    },
  });

  async function handleFileChange(file: File | undefined) {
    setImportError(null);
    setImportHint(null);
    setFileError(null);
    setRowErrors([]);
    setPreview(null);
    setPendingHours(null);

    if (!file) {
      return;
    }

    const read = await readCsvFile(file);
    if (!read.ok) {
      setFileError(read.error);
      return;
    }

    const parsed = parseHorariosCsv(read.text);
    if (!parsed.ok) {
      setFileError(parsed.fileError);
      setRowErrors(parsed.rowErrors);
      return;
    }

    setPreview(parsed.preview);
    setPendingHours(parsed.hours);
  }

  function handleImport() {
    if (!pendingHours || pendingHours.length === 0) {
      return;
    }

    const dirtyNote = formIsDirty
      ? " Hay cambios sin guardar en el formulario; se perderán al importar."
      : "";
    const confirmed = window.confirm(
      `Esto reemplaza el horario completo del negocio. Los días que no vengan en el archivo quedarán cerrados.${dirtyNote} ¿Continuar?`,
    );
    if (!confirmed) {
      return;
    }

    setImportError(null);
    setImportHint(null);
    importMutation.mutate(pendingHours);
  }

  return (
    <div className="flex flex-col gap-gutter-md rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md">
      <div>
        <h3 className="font-title text-title-md text-light-on-surface">
          Cargar horarios.csv
        </h3>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          El archivo reemplaza el horario semanal completo. Un día cerrado no
          lleva fila. Los textos del negocio no van en este CSV.
        </p>
      </div>

      <label className="flex flex-col gap-gutter-xs">
        <span className="font-label text-label-md text-light-on-surface">
          Archivo horarios.csv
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

      {preview && pendingHours ? (
        <div className="flex flex-col gap-gutter-sm">
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Vista previa: {preview.length}{" "}
            {preview.length === 1 ? "día abierto" : "días abiertos"}. El resto
            de la semana quedará cerrado.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-md border-collapse text-left">
              <thead>
                <tr className="border-b border-light-outline-variant">
                  <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">
                    Día
                  </th>
                  <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">
                    Abre
                  </th>
                  <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">
                    Cierra
                  </th>
                  <th className="px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant">
                    Comida
                  </th>
                </tr>
              </thead>
              <tbody>
                {preview.map((row) => (
                  <tr
                    key={`${row.line}-${row.weekday}`}
                    className="border-b border-light-outline-variant/60"
                  >
                    <td className="px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface">
                      {weekdayLabel(row.weekday)}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-light-on-surface">
                      {row.opensAt}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-light-on-surface">
                      {row.closesAt}
                    </td>
                    <td className="px-gutter-sm py-gutter-xs font-mono text-mono-sm text-light-on-surface">
                      {row.breakStartsAt && row.breakEndsAt
                        ? `${row.breakStartsAt}–${row.breakEndsAt}`
                        : "Sin comida"}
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
            {importMutation.isPending ? "Importando…" : "Reemplazar horario"}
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
    </div>
  );
}
