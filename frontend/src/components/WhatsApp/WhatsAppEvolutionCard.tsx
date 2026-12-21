import { useEffect, useState } from "react";
import { isAxiosError } from "axios";
import {
  Check,
  CircleAlert,
  CreditCard,
  LoaderCircle,
  MessageCircle,
  Power,
  RefreshCw,
  Server,
  ShieldCheck,
  Smartphone,
  WifiOff,
} from "lucide-react";
import {
  useConnectWhatsApp,
  useDisconnectWhatsApp,
  useWhatsAppIntegrationStatus,
} from "../../hooks/useWhatsAppIntegration";
import type { WhatsAppIntegrationStatus } from "../../types/whatsappIntegration";
import { Button } from "../ui/Button";

const STATUS_DETAILS: Record<
  WhatsAppIntegrationStatus,
  { label: string; description: string; tone: string }
> = {
  CONNECTED: {
    label: "Conectado",
    description: "A conta está disponível para notificações.",
    tone: "bg-emerald-300 text-emerald-950",
  },
  CONNECTING: {
    label: "Aguardando leitura",
    description: "Leia o QR Code no WhatsApp para concluir.",
    tone: "bg-amber-300 text-amber-950",
  },
  DISCONNECTED: {
    label: "Desconectado",
    description: "As notificações de WhatsApp estão pausadas.",
    tone: "bg-slate-200 text-slate-900",
  },
  NOT_CONFIGURED: {
    label: "Não configurado",
    description: "A configuração do servidor ainda não está completa.",
    tone: "bg-rose-200 text-rose-950",
  },
  INSTANCE_NOT_FOUND: {
    label: "Instância não encontrada",
    description: "A conexão configurada não foi localizada no servidor.",
    tone: "bg-rose-200 text-rose-950",
  },
  UNAVAILABLE: {
    label: "Indisponível",
    description: "Não foi possível consultar a Evolution API agora.",
    tone: "bg-orange-200 text-orange-950",
  },
  ERROR: {
    label: "Erro de integração",
    description: "O servidor retornou uma resposta que não pôde ser validada.",
    tone: "bg-rose-200 text-rose-950",
  },
};

function qrImageSource(value?: string | null): string | null {
  if (!value) return null;
  if (/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i.test(value)) {
    return value;
  }
  if (/^[a-z0-9+/=\s]+$/i.test(value)) {
    return `data:image/png;base64,${value.replace(/\s/g, "")}`;
  }
  return null;
}

function errorMessage(error: unknown): string {
  if (isAxiosError(error)) {
    return error.response?.data?.message ?? "Não foi possível concluir a operação.";
  }
  return "Não foi possível concluir a operação.";
}

export function WhatsAppEvolutionCard() {
  const statusQuery = useWhatsAppIntegrationStatus();
  const connect = useConnectWhatsApp();
  const disconnect = useDisconnectWhatsApp();
  const [qrCode, setQrCode] = useState<string | null>(null);

  const details = statusQuery.data;
  const status = details?.status;
  const presentation = status ? STATUS_DETAILS[status] : null;
  const isBusy = connect.isPending || disconnect.isPending;
  const actionError = connect.error ?? disconnect.error;
  const qrSource = qrImageSource(qrCode ?? details?.qrCode);

  useEffect(() => {
    if (status === "CONNECTED") setQrCode(null);
  }, [status]);

  const handleConnect = () => {
    connect.mutate(undefined, {
      onSuccess: (result) => {
        setQrCode(result.status === "CONNECTED" ? null : result.qrCode ?? null);
        connect.reset();
      },
    });
  };

  const handleDisconnect = () => {
    if (!window.confirm("Desconectar o WhatsApp? As notificações poderão falhar até uma nova conexão.")) {
      return;
    }
    disconnect.mutate(undefined, { onSuccess: () => setQrCode(null) });
  };

  return (
    <article className="relative isolate overflow-hidden rounded-[28px] border border-emerald-300/30 bg-[#092e2a] text-white shadow-2xl shadow-emerald-950/20">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_80%_15%,rgba(52,211,153,0.25),transparent_30%),linear-gradient(135deg,#123f38_0%,#082b29_48%,#101f29_100%)]" />
      <div className="absolute -right-20 -top-20 -z-10 size-64 rounded-full border-[36px] border-white/5" />

      <div className="grid gap-0 lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,.65fr)]">
        <div className="flex min-h-[430px] flex-col p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2 text-emerald-200">
                <MessageCircle className="size-5" aria-hidden="true" />
                <span className="text-xs font-bold uppercase tracking-[0.2em]">Evolution API</span>
              </div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">WhatsApp da clínica</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
                Canal compartilhado para notificações de agendamentos.
              </p>
            </div>
            <CreditCard className="size-9 text-white/50" aria-hidden="true" />
          </div>

          {statusQuery.isLoading ? (
            <div className="flex flex-1 items-center gap-3 text-slate-300" role="status">
                <LoaderCircle className="size-5 animate-spin" /> Conectando ao servidor...
            </div>
          ) : statusQuery.isError || !status || !presentation ? (
            <div className="my-8 rounded-2xl border border-orange-300/30 bg-orange-200/10 p-4" role="alert">
              <div className="flex gap-3">
                <CircleAlert className="size-5 shrink-0 text-orange-300" />
                <div>
                  <p className="font-semibold">Não foi possível verificar a conexão</p>
                  <p className="mt-1 text-sm text-slate-300">Tente consultar novamente. Isso não indica que a conta foi desconectada.</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="my-8 flex flex-1 flex-col justify-center gap-6">
              <div>
                <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${presentation.tone}`}>
                  {status === "CONNECTED" ? <Check className="size-3.5" /> : status === "DISCONNECTED" ? <WifiOff className="size-3.5" /> : <RefreshCw className={`size-3.5 ${status === "CONNECTING" ? "animate-spin" : ""}`} />}
                  {presentation.label}
                </span>
                <p className="mt-3 text-sm text-slate-300">{presentation.description}</p>
              </div>

              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                {details.instanceName && (
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <dt className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-400"><Server className="size-3.5" /> Conexão do servidor</dt>
                    <dd className="mt-1 font-mono text-slate-100">{details.instanceName}</dd>
                  </div>
                )}
                {(details.account?.name || details.account?.maskedNumber) && (
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <dt className="flex items-center gap-2 text-xs uppercase tracking-wider text-slate-400"><Smartphone className="size-3.5" /> Conta conectada</dt>
                    <dd className="mt-1 text-slate-100">{details.account.name ?? details.account.maskedNumber}</dd>
                    {details.account.name && details.account.maskedNumber && <dd className="text-xs text-slate-400">{details.account.maskedNumber}</dd>}
                  </div>
                )}
              </dl>
            </div>
          )}

          {actionError && <p role="alert" className="mb-4 rounded-xl bg-rose-400/15 p-3 text-sm text-rose-100">{errorMessage(actionError)}</p>}

          <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-5">
            {status !== "CONNECTED" && (
              <Button onClick={handleConnect} disabled={isBusy || statusQuery.isLoading} className="bg-emerald-400 text-emerald-950 hover:bg-emerald-300">
                {connect.isPending ? <LoaderCircle className="animate-spin" /> : <Power />}
                {qrSource ? "Atualizar QR Code" : "Conectar"}
              </Button>
            )}
            <Button variant="outline" onClick={() => statusQuery.refetch()} disabled={isBusy || statusQuery.isFetching} className="border-white/20 text-white hover:bg-white/10">
              <RefreshCw className={statusQuery.isFetching ? "animate-spin" : ""} /> Consultar status
            </Button>
            {status === "CONNECTED" && (
              <Button variant="outline" onClick={handleDisconnect} disabled={isBusy} className="border-rose-300/40 text-rose-100 hover:bg-rose-300/10">
                {disconnect.isPending ? <LoaderCircle className="animate-spin" /> : <WifiOff />} Desconectar
              </Button>
            )}
            {details?.checkedAt && (
              <span className="ml-auto text-xs text-slate-400">Verificado em {new Date(details.checkedAt).toLocaleString("pt-BR")}</span>
            )}
          </div>
        </div>

        <aside className="border-t border-white/10 bg-black/20 p-6 sm:p-8 lg:border-l lg:border-t-0">
          {qrSource && status !== "CONNECTED" ? (
            <div className="flex h-full flex-col justify-center">
              <div className="mx-auto w-full max-w-[280px] rounded-3xl bg-white p-4 shadow-xl">
                <img src={qrSource} alt="QR Code para conectar o WhatsApp" className="aspect-square w-full" />
              </div>
              <h3 className="mt-6 font-semibold">Conecte pelo celular</h3>
              <ol className="mt-3 space-y-2 text-sm leading-6 text-slate-300">
                <li>1. Abra o WhatsApp.</li>
                <li>2. Acesse Aparelhos conectados.</li>
                <li>3. Toque em Conectar aparelho e leia o código.</li>
              </ol>
            </div>
          ) : (
            <div className="flex h-full flex-col justify-center rounded-3xl border border-dashed border-white/15 p-6">
              <ShieldCheck className="size-9 text-emerald-300" aria-hidden="true" />
              <h3 className="mt-5 text-lg font-semibold">Conexão protegida</h3>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                O navegador acessa apenas a API da clínica. Chaves, credenciais e dados internos da sessão não são exibidos.
              </p>
              <p className="mt-5 text-xs leading-5 text-slate-400">
                O QR Code aparece somente durante a conexão e é removido assim que a conta conecta ou a página é fechada.
              </p>
            </div>
          )}
        </aside>
      </div>
    </article>
  );
}
