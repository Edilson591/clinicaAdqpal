import { AlertTriangle } from "lucide-react";
import { useWhatsAppOperationalStatus } from "../../hooks/useWhatsAppIntegration";

export function WhatsAppOperationalWarning() {
  const { data, isError } = useWhatsAppOperationalStatus();
  const status = isError ? "UNKNOWN" : data?.status;

  if (!status || status === "CONNECTED") return null;

  const message =
    status === "DISCONNECTED"
      ? "O WhatsApp está desconectado. O agendamento pode ser salvo normalmente, mas a notificação não poderá ser enviada."
      : "Não foi possível verificar a conexão do WhatsApp. Você pode salvar o agendamento normalmente, mas o envio da notificação não está garantido.";

  return (
    <div
      role="status"
      className="mb-5 flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100"
    >
      <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}
