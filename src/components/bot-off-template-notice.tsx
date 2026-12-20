export function BotOffTemplateNotice() {
  return (
    <p
      className="rounded border border-warning/30 bg-warning-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-warning-container"
      role="status"
    >
      El bot está apagado. Puedes llenar horarios y servicios a mano, o subir
      la plantilla CSV. WhatsApp no ofrece esta carga. Cuando revises los
      datos, enciende el bot desde Conversaciones.
    </p>
  )
}
